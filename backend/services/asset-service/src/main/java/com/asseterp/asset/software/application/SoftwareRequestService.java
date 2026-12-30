package com.asseterp.asset.software.application;

import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.activity.domain.ActivityScope;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.common.audit.AuditResult;
import com.asseterp.asset.asset.application.AssetService;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.config.IdentifierConfig;
import com.asseterp.asset.employee.domain.Employee;
import com.asseterp.asset.employee.persistence.EmployeeRepository;
import com.asseterp.asset.rbac.domain.ActorCategory;
import com.asseterp.asset.rbac.persistence.UserRoleAssignmentRepository;
import com.asseterp.asset.software.api.dto.CreateLicenseAllocationRequest;
import com.asseterp.asset.software.api.dto.CreateSoftwareInstallationRequest;
import com.asseterp.asset.software.api.dto.LicenseAllocationResponse;
import com.asseterp.asset.software.api.dto.SoftwareInstallationResponse;
import com.asseterp.asset.software.api.dto.LicenseReservationDtos.ConvertLicenseReservationRequest;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.AllocateRequestLicensePayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.AssignSoftwareTaskPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.CancelSoftwareRequestPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.ConfirmSoftwareRequestPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.CreateSoftwareRequestPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.PreliminaryLicenseCheckResponse;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.RecordActivationPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.RecordSoftwareTaskResultPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.ReportSoftwareProblemPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.ReserveRequestLicensePayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.ReviewSoftwareRequestPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.SoftwareRequestHistoryResponse;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.SoftwareRequestResponse;
import com.asseterp.asset.software.domain.AllocationTargetType;
import com.asseterp.asset.software.domain.InstallationComplianceStatus;
import com.asseterp.asset.software.domain.InstallationTaskStatus;
import com.asseterp.asset.software.domain.LicenseActivationStatus;
import com.asseterp.asset.software.domain.LicenseAllocation;
import com.asseterp.asset.software.domain.LicenseAllocationStatus;
import com.asseterp.asset.software.domain.LicenseReservationStatus;
import com.asseterp.asset.software.domain.LicenseSeatReservation;
import com.asseterp.asset.software.domain.PreliminaryLicenseStatus;
import com.asseterp.asset.software.domain.SoftwareInstallation;
import com.asseterp.asset.software.domain.SoftwareLicense;
import com.asseterp.asset.software.domain.SoftwareLicenseStatus;
import com.asseterp.asset.software.domain.SoftwareProduct;
import com.asseterp.asset.software.domain.SoftwareRequest;
import com.asseterp.asset.software.domain.SoftwareRequestHistory;
import com.asseterp.asset.software.domain.SoftwareRequestStatus;
import com.asseterp.asset.software.persistence.LicenseAllocationRepository;
import com.asseterp.asset.software.persistence.SoftwareInstallationRepository;
import com.asseterp.asset.software.persistence.SoftwareLicenseRepository;
import com.asseterp.asset.software.persistence.SoftwareRequestHistoryRepository;
import com.asseterp.asset.software.persistence.SoftwareRequestRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.CommonRoles;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Coordinates the integrated single-request Software workflow:
 * Submit -> Review & Preliminary Check -> Install (Tech) -> Allocate License (Officer)
 * -> Activate (Tech, if required) -> Compliance Check -> Employee Confirm -> Completed.
 */
@Service
public class SoftwareRequestService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "requestNumber", "submittedAt", "status", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "submittedAt").and(Sort.by(Sort.Direction.DESC, "id"));
    private static final List<SoftwareRequestStatus> CLOSED_STATUSES =
            List.of(SoftwareRequestStatus.REJECTED, SoftwareRequestStatus.COMPLETED, SoftwareRequestStatus.CANCELLED);

    private final SoftwareRequestRepository requestRepository;
    private final SoftwareRequestHistoryRepository historyRepository;
    private final SoftwareProductService productService;
    private final SoftwareLicenseRepository licenseRepository;
    private final LicenseAllocationRepository allocationRepository;
    private final SoftwareInstallationRepository installationRepository;
    private final SoftwareInstallationService installationService;
    private final LicenseAllocationService allocationService;
    private final SoftwareComplianceService complianceService;
    private final AssetRepository assetRepository;
    private final AssetAssignmentRepository assignmentRepository;
    private final EmployeeRepository employeeRepository;
    private final UserRoleAssignmentRepository roleAssignmentRepository;
    private final BusinessIdentifierGenerator identifierGenerator;
    private final OperationalActivityService activityService;
    private final AuditPublisher auditPublisher;
    private LicenseReservationService reservationService;

    @Autowired(required = false)
    public void setReservationService(LicenseReservationService reservationService) {
        this.reservationService = reservationService;
    }

    public SoftwareRequestService(
            SoftwareRequestRepository requestRepository,
            SoftwareRequestHistoryRepository historyRepository,
            SoftwareProductService productService,
            SoftwareLicenseRepository licenseRepository,
            LicenseAllocationRepository allocationRepository,
            SoftwareInstallationRepository installationRepository,
            SoftwareInstallationService installationService,
            LicenseAllocationService allocationService,
            SoftwareComplianceService complianceService,
            AssetRepository assetRepository,
            AssetAssignmentRepository assignmentRepository,
            EmployeeRepository employeeRepository,
            UserRoleAssignmentRepository roleAssignmentRepository,
            BusinessIdentifierGenerator identifierGenerator,
            OperationalActivityService activityService,
            AuditPublisher auditPublisher) {
        this.requestRepository = requestRepository;
        this.historyRepository = historyRepository;
        this.productService = productService;
        this.licenseRepository = licenseRepository;
        this.allocationRepository = allocationRepository;
        this.installationRepository = installationRepository;
        this.installationService = installationService;
        this.allocationService = allocationService;
        this.complianceService = complianceService;
        this.assetRepository = assetRepository;
        this.assignmentRepository = assignmentRepository;
        this.employeeRepository = employeeRepository;
        this.roleAssignmentRepository = roleAssignmentRepository;
        this.identifierGenerator = identifierGenerator;
        this.activityService = activityService;
        this.auditPublisher = auditPublisher;
    }

    @Transactional
    public SoftwareRequestResponse submit(CreateSoftwareRequestPayload payload, Authentication auth) {
        String caller = SecuritySubjectUtils.requireSubject(auth);
        SoftwareProduct product = productService.requireProduct(payload.softwareProductId());
        if (!product.isActive()) {
            throw new BusinessRuleException(
                    "SOFTWARE_PRODUCT_INACTIVE",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Software product '" + product.getProductCode() + "' is inactive and cannot be requested.");
        }

        Asset asset = assetRepository.findWithDetailsById(payload.assetId())
                .orElseThrow(() -> new ResourceNotFoundException("Hardware asset not found: " + payload.assetId()));
        if (asset.getStatus() == AssetStatus.DISPOSED || asset.getStatus() == AssetStatus.PENDING_DISPOSAL) {
            throw new ResourceConflictException(
                    "ASSET_NOT_ELIGIBLE",
                    "Cannot request software installation on a disposed or pending-disposal device.");
        }

        AssetAssignment activeAssignment = assignmentRepository
                .findFirstByAssetIdAndStatusIn(asset.getId(), List.of(AssignmentStatus.ACTIVE))
                .orElseThrow(() -> new ResourceConflictException(
                        "ASSET_NOT_ASSIGNED",
                        "Target hardware must be actively assigned before submitting a software request."));

        if (!caller.equals(activeAssignment.getCustodianSubjectId())) {
            throw new ForbiddenOperationException(
                    "ASSET_NOT_OWNED",
                    "You may only submit software requests for hardware devices assigned to you.");
        }

        if (requestRepository.existsByAssetIdAndSoftwareProductIdAndStatusNotIn(
                asset.getId(), product.getId(), CLOSED_STATUSES)) {
            throw new ResourceConflictException(
                    "DUPLICATE_SOFTWARE_REQUEST",
                    "An active software request already exists for " + product.getName() + " on " + asset.getAssetTag() + ".");
        }

        Employee employee = employeeRepository.findWithDepartmentByKeycloakUserId(caller).orElse(null);
        String requestNumber = identifierGenerator.nextId(
                IdentifierConfig.PREFIX_SOFTWARE_REQUEST, IdentifierConfig.SEQ_SOFTWARE_REQUEST);

        try {
            SoftwareRequest saved = requestRepository.saveAndFlush(SoftwareRequest.submit(
                    requestNumber,
                    product,
                    asset,
                    employee,
                    caller,
                    activeAssignment.getDepartment(),
                    payload.justification(),
                    payload.notes()));

            recordHistory(saved, caller, "SUBMIT_SOFTWARE_REQUEST", null, saved.getStatus().name(), payload.justification());
            activityService.record("SUBMIT_SOFTWARE_REQUEST", ActivityScope.CUSTODIAN, "SOFTWARE_REQUEST",
                    saved.getId(), saved.getRequestNumber(), caller,
                    "Requested " + product.getName() + " for " + asset.getAssetTag());
            auditPublisher.publish("SOFTWARE_REQUEST", saved.getId(), "SUBMIT_SOFTWARE_REQUEST",
                    Map.of("requestNumber", saved.getRequestNumber(),
                            "assetTag", asset.getAssetTag(),
                            "productCode", product.getProductCode()));
            return SoftwareRequestResponse.from(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "DUPLICATE_SOFTWARE_REQUEST",
                    "An active software request already exists for this product and hardware device.");
        }
    }

    @Transactional(readOnly = true)
    public PreliminaryLicenseCheckResponse checkPreliminaryAvailability(Long requestId) {
        SoftwareRequest req = requireWithDetails(requestId);
        PreliminaryLicenseCheckResponse result = evaluatePreliminaryAvailability(req);
        auditPublisher.publishChange(
                "SOFTWARE_REQUEST",
                req.getId(),
                req.getRequestNumber(),
                "LICENSE_AVAILABILITY_CHECKED",
                req.getEmployee() != null ? req.getEmployee().getEmployeeCode() : null,
                AuditResult.SUCCESS,
                result.note(),
                Map.of(),
                Map.of("status", result.status().name(),
                        "totalAvailableSeats", result.totalAvailableSeats(),
                        "availableEntitlementCount", result.availableEntitlementCount()),
                Map.of("productCode", req.getSoftwareProduct().getProductCode()));
        return result;
    }

    @Transactional
    public SoftwareRequestResponse review(Long requestId, ReviewSoftwareRequestPayload payload, String actor) {
        SoftwareRequest req = requireWithDetails(requestId);
        if (req.getStatus() != SoftwareRequestStatus.SUBMITTED
                && req.getStatus() != SoftwareRequestStatus.UNDER_REVIEW
                && req.getStatus() != SoftwareRequestStatus.PENDING_LICENSE_AVAILABILITY) {
            throw new ResourceConflictException(
                    "INVALID_REQUEST_STATE",
                    "Request " + req.getRequestNumber() + " cannot be reviewed in status " + req.getStatus() + ".");
        }

        String prev = req.getStatus().name();
        if (!payload.approved()) {
            if (payload.remarks() == null || payload.remarks().isBlank()) {
                throw new BusinessRuleException(
                        "REJECTION_REASON_REQUIRED",
                        HttpStatus.BAD_REQUEST,
                        "A reason is required when rejecting a software request.");
            }
            req.reject(actor, payload.remarks());
            SoftwareRequest saved = requestRepository.saveAndFlush(req);
            recordHistory(saved, actor, "REJECT_SOFTWARE_REQUEST", prev, saved.getStatus().name(), payload.remarks());
            activityService.record("REJECT_SOFTWARE_REQUEST", ActivityScope.ASSET, "SOFTWARE_REQUEST",
                    saved.getId(), saved.getRequestNumber(), saved.getRequesterSubjectId(),
                    "Rejected request " + saved.getRequestNumber() + ": " + payload.remarks().trim());
            auditPublisher.publishChange("SOFTWARE_REQUEST", saved.getId(), saved.getRequestNumber(),
                    "REJECT_SOFTWARE_REQUEST", saved.getEmployee() != null ? saved.getEmployee().getEmployeeCode() : null,
                    AuditResult.REJECTED, payload.remarks(),
                    Map.of("status", prev), Map.of("status", saved.getStatus().name()),
                    Map.of("assetTag", saved.getAsset().getAssetTag(), "productCode", saved.getSoftwareProduct().getProductCode()));
            return SoftwareRequestResponse.from(saved);
        }

        // Step 2 & 3: Check eligibility (excluding allocated + reserved seats) and reserve a seat atomically
        PreliminaryLicenseCheckResponse check = evaluatePreliminaryAvailability(req);
        boolean licenseRequired = req.getSoftwareProduct().isLicenseRequired();

        if (!licenseRequired) {
            String note = (payload.remarks() != null && !payload.remarks().isBlank())
                    ? payload.remarks().trim() + " | " + check.note()
                    : check.note();
            req.approveForInstallation(actor, check.status(), note);
            SoftwareRequest saved = requestRepository.saveAndFlush(req);
            recordHistory(saved, actor, "APPROVE_FOR_INSTALLATION", prev, saved.getStatus().name(), note);
            activityService.record("APPROVE_SOFTWARE_FOR_INSTALLATION", ActivityScope.ASSET, "SOFTWARE_REQUEST",
                    saved.getId(), saved.getRequestNumber(), saved.getRequesterSubjectId(),
                    "Approved " + saved.getRequestNumber() + " for installation (" + check.status() + ")");
            auditPublisher.publishChange("SOFTWARE_REQUEST", saved.getId(), saved.getRequestNumber(),
                    "APPROVE_SOFTWARE_FOR_INSTALLATION", saved.getEmployee() != null ? saved.getEmployee().getEmployeeCode() : null,
                    AuditResult.SUCCESS, note,
                    Map.of("status", prev), Map.of("status", saved.getStatus().name()),
                    Map.of("assetTag", saved.getAsset().getAssetTag(), "preliminaryLicenseStatus", check.status().name()));
            return SoftwareRequestResponse.from(saved);
        }

        if (reservationService != null) {
            Optional<LicenseSeatReservation> reservedOpt = reservationService.tryReserveForRequest(
                    req, payload.softwareLicenseId(), payload.allocationTargetType(), actor, payload.remarks());
            if (reservedOpt.isEmpty()) {
                req.markPendingLicenseAvailability(actor, PreliminaryLicenseStatus.UNAVAILABLE, check.note());
                SoftwareRequest saved = requestRepository.saveAndFlush(req);
                recordHistory(saved, actor, "PENDING_LICENSE_AVAILABILITY", prev, saved.getStatus().name(),
                        "No eligible seat available to reserve. " + check.note());
                activityService.record("SOFTWARE_REQUEST_PENDING_LICENSE", ActivityScope.ASSET, "SOFTWARE_REQUEST",
                        saved.getId(), saved.getRequestNumber(), saved.getRequesterSubjectId(), check.note());
                return SoftwareRequestResponse.from(saved);
            }

            LicenseSeatReservation reservation = reservedOpt.get();
            String note = "Reserved seat " + reservation.getReservationCode()
                    + " on " + reservation.getSoftwareLicense().getLicenseCode()
                    + " (expires " + reservation.getExpiresAt() + ")"
                    + ((payload.remarks() != null && !payload.remarks().isBlank()) ? " | " + payload.remarks().trim() : "");
            req.approveForInstallation(actor, PreliminaryLicenseStatus.AVAILABLE, note);
            SoftwareRequest saved = requestRepository.saveAndFlush(req);
            recordHistory(saved, actor, "APPROVE_FOR_INSTALLATION", prev, saved.getStatus().name(), note);
            activityService.record("APPROVE_SOFTWARE_FOR_INSTALLATION", ActivityScope.ASSET, "SOFTWARE_REQUEST",
                    saved.getId(), saved.getRequestNumber(), saved.getRequesterSubjectId(),
                    "Approved " + saved.getRequestNumber() + " with reserved seat " + reservation.getReservationCode());
            auditPublisher.publishChange("SOFTWARE_REQUEST", saved.getId(), saved.getRequestNumber(),
                    "APPROVE_SOFTWARE_FOR_INSTALLATION", saved.getEmployee() != null ? saved.getEmployee().getEmployeeCode() : null,
                    AuditResult.SUCCESS, note,
                    Map.of("status", prev),
                    Map.of("status", saved.getStatus().name(),
                            "reservationCode", reservation.getReservationCode(),
                            "licenseCode", reservation.getSoftwareLicense().getLicenseCode()),
                    Map.of("assetTag", saved.getAsset().getAssetTag(), "preliminaryLicenseStatus", "AVAILABLE"));
            return SoftwareRequestResponse.from(saved);
        }

        // Fallback when reservationService is absent in isolated unit tests constructing SoftwareRequestService directly
        if (check.status() == PreliminaryLicenseStatus.UNAVAILABLE) {
            req.markPendingLicenseAvailability(actor, check.status(), check.note());
            SoftwareRequest saved = requestRepository.saveAndFlush(req);
            recordHistory(saved, actor, "PENDING_LICENSE_AVAILABILITY", prev, saved.getStatus().name(), check.note());
            activityService.record("SOFTWARE_REQUEST_PENDING_LICENSE", ActivityScope.ASSET, "SOFTWARE_REQUEST",
                    saved.getId(), saved.getRequestNumber(), saved.getRequesterSubjectId(), check.note());
            return SoftwareRequestResponse.from(saved);
        }

        String note = (payload.remarks() != null && !payload.remarks().isBlank())
                ? payload.remarks().trim() + " | " + check.note()
                : check.note();
        req.approveForInstallation(actor, check.status(), note);
        SoftwareRequest saved = requestRepository.saveAndFlush(req);
        recordHistory(saved, actor, "APPROVE_FOR_INSTALLATION", prev, saved.getStatus().name(), note);
        activityService.record("APPROVE_SOFTWARE_FOR_INSTALLATION", ActivityScope.ASSET, "SOFTWARE_REQUEST",
                saved.getId(), saved.getRequestNumber(), saved.getRequesterSubjectId(),
                "Approved " + saved.getRequestNumber() + " for installation (" + check.status() + ")");
        auditPublisher.publishChange("SOFTWARE_REQUEST", saved.getId(), saved.getRequestNumber(),
                "APPROVE_SOFTWARE_FOR_INSTALLATION", saved.getEmployee() != null ? saved.getEmployee().getEmployeeCode() : null,
                AuditResult.SUCCESS, note,
                Map.of("status", prev), Map.of("status", saved.getStatus().name()),
                Map.of("assetTag", saved.getAsset().getAssetTag(), "preliminaryLicenseStatus", check.status().name()));
        return SoftwareRequestResponse.from(saved);
    }

    @Transactional
    public SoftwareRequestResponse reserveLicenseForRequest(
            Long requestId,
            ReserveRequestLicensePayload payload,
            String actor) {
        SoftwareRequest req = requireWithDetails(requestId);
        if (!req.getSoftwareProduct().isLicenseRequired()) {
            throw new BusinessRuleException(
                    "LICENSE_NOT_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "This software product does not require a license seat reservation.");
        }
        if (req.getStatus() != SoftwareRequestStatus.PENDING_LICENSE_AVAILABILITY
                && req.getStatus() != SoftwareRequestStatus.APPROVED_FOR_INSTALLATION) {
            throw new ResourceConflictException(
                    "RESERVATION_STAGE_INVALID",
                    "Cannot reserve a license seat in status " + req.getStatus() + ".");
        }
        if (reservationService == null) {
            throw new BusinessRuleException(
                    "RESERVATION_SERVICE_UNAVAILABLE",
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "License reservation service is not configured.");
        }
        Optional<LicenseSeatReservation> reservedOpt = reservationService.tryReserveForRequest(
                req,
                payload != null ? payload.softwareLicenseId() : null,
                payload != null ? payload.allocationTargetType() : null,
                actor,
                payload != null ? payload.notes() : null);
        if (reservedOpt.isEmpty()) {
            throw new ResourceConflictException(
                    "NO_AVAILABLE_SEATS",
                    "No eligible license seat is currently available to reserve for " + req.getSoftwareProduct().getName() + ".");
        }
        LicenseSeatReservation reservation = reservedOpt.get();
        String prev = req.getStatus().name();
        String note = "Reserved seat " + reservation.getReservationCode()
                + " on " + reservation.getSoftwareLicense().getLicenseCode();
        if (req.getStatus() == SoftwareRequestStatus.PENDING_LICENSE_AVAILABILITY) {
            req.approveForInstallation(actor, PreliminaryLicenseStatus.AVAILABLE, note);
        }
        SoftwareRequest saved = requestRepository.saveAndFlush(req);
        recordHistory(saved, actor, "LICENSE_SEAT_RESERVED", prev, saved.getStatus().name(), note);
        activityService.record("LICENSE_SEAT_RESERVED", ActivityScope.ASSET, "SOFTWARE_REQUEST",
                saved.getId(), saved.getRequestNumber(), saved.getRequesterSubjectId(), note);
        return SoftwareRequestResponse.from(saved);
    }

    @Transactional
    public SoftwareRequestResponse assignTechnician(Long requestId, AssignSoftwareTaskPayload payload, String actor) {
        SoftwareRequest req = requireWithDetails(requestId);
        if (req.getStatus() != SoftwareRequestStatus.APPROVED_FOR_INSTALLATION
                && req.getStatus() != SoftwareRequestStatus.INSTALLATION_IN_PROGRESS) {
            throw new ResourceConflictException(
                    "TASK_NOT_ASSIGNABLE",
                    "Installation task for " + req.getRequestNumber() + " cannot be assigned in status " + req.getStatus() + ".");
        }
        String techId = payload.technicianSubjectId().trim();
        if (!roleAssignmentRepository.existsActiveRoleForUserAndActorCategory(techId, ActorCategory.WORKSHOP_TECHNICIAN)) {
            throw new BusinessRuleException(
                    "INVALID_TECHNICIAN",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Assigned user must hold an active WORKSHOP_TECHNICIAN role.");
        }
        boolean isReassign = req.getAssignedTechnicianSubjectId() != null;
        if (isReassign && (payload.reason() == null || payload.reason().isBlank())) {
            throw new BusinessRuleException(
                    "REASSIGN_REASON_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "A reason is required when reassigning a technician.");
        }

        String prev = req.getInstallationTaskStatus() != null ? req.getInstallationTaskStatus().name() : null;
        req.assignTechnician(techId, actor);
        SoftwareRequest saved = requestRepository.saveAndFlush(req);
        recordHistory(saved, actor,
                isReassign ? "REASSIGN_INSTALLATION_TASK" : "ASSIGN_INSTALLATION_TASK",
                prev, saved.getInstallationTaskStatus().name(),
                isReassign ? payload.reason() : "Assigned to technician " + techId);
        activityService.record(
                isReassign ? "REASSIGN_SOFTWARE_TASK" : "ASSIGN_SOFTWARE_TASK",
                ActivityScope.ASSET, "SOFTWARE_REQUEST",
                saved.getId(), saved.getRequestNumber(), techId,
                (isReassign ? "Reassigned" : "Assigned") + " installation task " + saved.getRequestNumber());
        auditPublisher.publishChange("SOFTWARE_REQUEST", saved.getId(), saved.getRequestNumber(),
                isReassign ? "REASSIGN_SOFTWARE_TASK" : "ASSIGN_SOFTWARE_TASK",
                saved.getEmployee() != null ? saved.getEmployee().getEmployeeCode() : null,
                AuditResult.SUCCESS, payload.reason(),
                Map.of("installationTaskStatus", prev != null ? prev : ""),
                Map.of("installationTaskStatus", saved.getInstallationTaskStatus().name(), "technicianSubjectId", techId),
                Map.of("assetTag", saved.getAsset().getAssetTag()));
        return SoftwareRequestResponse.from(saved);
    }

    @Transactional
    public SoftwareRequestResponse startInstallation(Long requestId, Authentication auth) {
        SoftwareRequest req = requireWithDetails(requestId);
        String caller = SecuritySubjectUtils.requireSubject(auth);
        assertAssignedTechnicianOrAdmin(req, caller, auth);

        if (req.getInstallationTaskStatus() != InstallationTaskStatus.ASSIGNED
                && req.getInstallationTaskStatus() != InstallationTaskStatus.INSTALLATION_FAILED) {
            throw new ResourceConflictException(
                    "TASK_CANNOT_START",
                    "Task must be ASSIGNED (or retried after failure) before starting.");
        }
        // Step 4 guardrail: licensed software cannot start installation without an active, valid reservation
        if (req.getSoftwareProduct().isLicenseRequired() && reservationService != null) {
            LicenseSeatReservation reservation = req.getLicenseReservation();
            if (reservation == null || !reservation.isUsableNow(Instant.now())) {
                throw new ResourceConflictException(
                        "RESERVATION_REQUIRED_OR_INVALID",
                        "An active, non-expired license seat reservation is required before starting installation. "
                                + "Ask the Asset Officer to reserve an eligible seat.");
            }
            reservationService.protectDuringInstallation(reservation.getId());
        }
        String prev = req.getStatus().name();
        req.startInstallation();
        SoftwareRequest saved = requestRepository.saveAndFlush(req);
        recordHistory(saved, caller, "START_INSTALLATION", prev, saved.getStatus().name(), "Technician started installation");
        auditPublisher.publishChange("SOFTWARE_REQUEST", saved.getId(), saved.getRequestNumber(),
                "SOFTWARE_INSTALLATION_STARTED",
                saved.getEmployee() != null ? saved.getEmployee().getEmployeeCode() : null,
                AuditResult.SUCCESS,
                "Technician started installation",
                Map.of("status", prev),
                Map.of("status", saved.getStatus().name(),
                        "reservationCode", saved.getLicenseReservation() != null
                                ? saved.getLicenseReservation().getReservationCode() : ""),
                Map.of("assetTag", saved.getAsset().getAssetTag()));
        return SoftwareRequestResponse.from(saved);
    }

    @Transactional
    public SoftwareRequestResponse recordInstallationResult(
            Long requestId,
            RecordSoftwareTaskResultPayload payload,
            Authentication auth) {
        SoftwareRequest req = requireWithDetails(requestId);
        String caller = SecuritySubjectUtils.requireSubject(auth);
        assertAssignedTechnicianOrAdmin(req, caller, auth);

        if (req.getInstallationTaskStatus() != InstallationTaskStatus.ASSIGNED
                && req.getInstallationTaskStatus() != InstallationTaskStatus.IN_PROGRESS
                && req.getInstallationTaskStatus() != InstallationTaskStatus.INSTALLATION_FAILED) {
            throw new ResourceConflictException(
                    "INSTALLATION_RESULT_NOT_ALLOWED",
                    "Installation result cannot be recorded for task status " + req.getInstallationTaskStatus() + ".");
        }

        String prev = req.getStatus().name();
        if (!payload.succeeded()) {
            if (payload.failureReason() == null || payload.failureReason().isBlank()) {
                throw new BusinessRuleException(
                        "FAILURE_REASON_REQUIRED",
                        HttpStatus.BAD_REQUEST,
                        "A failure reason is required when reporting an unsuccessful installation.");
            }
            req.recordInstallationFailure(payload.failureReason(), payload.notes());
            if (reservationService != null
                    && req.getLicenseReservation() != null
                    && req.getLicenseReservation().getStatus() == LicenseReservationStatus.RESERVED) {
                reservationService.release(
                        req.getLicenseReservation().getId(),
                        "Released after installation failure: " + payload.failureReason().trim(),
                        caller);
            }
            SoftwareRequest saved = requestRepository.saveAndFlush(req);
            recordHistory(saved, caller, "INSTALLATION_FAILED", prev, saved.getStatus().name(), payload.failureReason());
            activityService.record("SOFTWARE_INSTALLATION_FAILED", ActivityScope.ASSET, "SOFTWARE_REQUEST",
                    saved.getId(), saved.getRequestNumber(), saved.getRequesterSubjectId(),
                    "Installation failed for " + saved.getRequestNumber() + ": " + payload.failureReason().trim());
            auditPublisher.publishChange("SOFTWARE_REQUEST", saved.getId(), saved.getRequestNumber(),
                    "SOFTWARE_INSTALLATION_FAILED", saved.getEmployee() != null ? saved.getEmployee().getEmployeeCode() : null,
                    AuditResult.FAILED, payload.failureReason(),
                    Map.of("status", prev), Map.of("status", saved.getStatus().name()),
                    Map.of("assetTag", saved.getAsset().getAssetTag()));
            return SoftwareRequestResponse.from(saved);
        }

        // Reuse existing SoftwareInstallation record without allocating any license seat!
        SoftwareInstallation installation = installationRepository
                .findFirstByAssetIdAndSoftwareProductIdAndStatusOrderByIdDesc(
                        req.getAsset().getId(), req.getSoftwareProduct().getId(),
                        com.asseterp.asset.software.domain.InstallationStatus.INSTALLED)
                .orElse(null);

        if (installation == null) {
            SoftwareInstallationResponse createdInstall = installationService.recordInstallation(
                    new CreateSoftwareInstallationRequest(
                            req.getAsset().getId(),
                            req.getSoftwareProduct().getId(),
                            null,
                            payload.installedVersion(),
                            payload.installationDate(),
                            caller,
                            payload.notes() != null && !payload.notes().isBlank()
                                    ? "[" + req.getRequestNumber() + "] " + payload.notes().trim()
                                    : "Installed via " + req.getRequestNumber()),
                    caller);
            installation = installationRepository.findWithDetailsById(createdInstall.id())
                    .orElseThrow(() -> new ResourceNotFoundException("Created installation not found"));
        }

        boolean licenseRequired = req.getSoftwareProduct().isLicenseRequired();
        if (reservationService != null
                && req.getLicenseReservation() != null
                && req.getLicenseReservation().getStatus() == LicenseReservationStatus.RESERVED) {
            reservationService.clearInstallationProtection(req.getLicenseReservation().getId());
        }
        req.recordInstallationSuccess(installation, payload.installedVersion(), payload.notes(), licenseRequired);
        SoftwareRequest saved = requestRepository.saveAndFlush(req);

        recordHistory(saved, caller, "INSTALLATION_SUCCEEDED", prev, saved.getStatus().name(),
                licenseRequired
                        ? "Installed v" + (payload.installedVersion() != null ? payload.installedVersion() : "N/A")
                                + "; awaiting Asset Officer license allocation."
                        : "Installed free/unlicensed software; awaiting employee confirmation.");
        activityService.record("SOFTWARE_INSTALLED_FOR_REQUEST", ActivityScope.ASSET, "SOFTWARE_REQUEST",
                saved.getId(), saved.getRequestNumber(), saved.getRequesterSubjectId(),
                "Installed " + req.getSoftwareProduct().getName() + " on " + req.getAsset().getAssetTag());
        auditPublisher.publishChange("SOFTWARE_REQUEST", saved.getId(), saved.getRequestNumber(),
                "SOFTWARE_INSTALLED_FOR_REQUEST", saved.getEmployee() != null ? saved.getEmployee().getEmployeeCode() : null,
                AuditResult.SUCCESS, payload.notes(),
                Map.of("status", prev),
                Map.of("status", saved.getStatus().name(), "installedVersion", payload.installedVersion() != null ? payload.installedVersion() : ""),
                Map.of("assetTag", req.getAsset().getAssetTag(), "productCode", req.getSoftwareProduct().getProductCode()));
        return SoftwareRequestResponse.from(saved);
    }

    @Transactional
    public SoftwareRequestResponse allocateLicense(
            Long requestId,
            AllocateRequestLicensePayload payload,
            String actor) {
        SoftwareRequest req = requireWithDetails(requestId);
        // Idempotent retry if reservation was already converted to an active allocation
        if (req.getStatus() != SoftwareRequestStatus.INSTALLED_PENDING_LICENSE) {
            if (req.getLicenseAllocation() != null
                    && req.getLicenseReservation() != null
                    && req.getLicenseReservation().getStatus() == LicenseReservationStatus.ALLOCATED) {
                return SoftwareRequestResponse.from(req);
            }
            throw new ResourceConflictException(
                    "ALLOCATION_STAGE_INVALID",
                    "License allocation is only allowed after successful installation (status INSTALLED_PENDING_LICENSE). Current status: "
                            + req.getStatus());
        }

        LicenseAllocationResponse allocatedResp;
        SoftwareLicense license;
        if (reservationService != null && req.getLicenseReservation() != null) {
            LicenseSeatReservation reservation = req.getLicenseReservation();
            if (payload.softwareLicenseId() != null
                    && !payload.softwareLicenseId().equals(reservation.getSoftwareLicense().getId())) {
                throw new BusinessRuleException(
                        "RESERVATION_LICENSE_MISMATCH",
                        HttpStatus.BAD_REQUEST,
                        "Request holds reservation " + reservation.getReservationCode()
                                + " on license " + reservation.getSoftwareLicense().getLicenseCode()
                                + ". Release that reservation first to switch entitlements.");
            }
            allocatedResp = reservationService.convertToAllocation(
                    reservation.getId(),
                    new ConvertLicenseReservationRequest(payload.notes()),
                    actor);
            license = licenseRepository.findWithDetailsById(allocatedResp.softwareLicenseId())
                    .orElseThrow(() -> new ResourceNotFoundException("Software license not found"));
        } else {
            license = licenseRepository.findWithDetailsById(payload.softwareLicenseId())
                    .orElseThrow(() -> new ResourceNotFoundException("Software license not found: " + payload.softwareLicenseId()));
            if (!license.getSoftwareProduct().getId().equals(req.getSoftwareProduct().getId())) {
                throw new BusinessRuleException(
                        "LICENSE_PRODUCT_MISMATCH",
                        HttpStatus.BAD_REQUEST,
                        "Selected license belongs to a different software product than " + req.getSoftwareProduct().getProductCode() + ".");
            }

            Long targetEmployeeId = payload.allocationTargetType() == AllocationTargetType.EMPLOYEE
                    ? (req.getEmployee() != null ? req.getEmployee().getId() : null)
                    : null;
            Long targetAssetId = payload.allocationTargetType() == AllocationTargetType.DEVICE
                    ? req.getAsset().getId()
                    : null;

            allocatedResp = allocationService.allocate(
                    new CreateLicenseAllocationRequest(
                            payload.softwareLicenseId(),
                            payload.allocationTargetType(),
                            targetEmployeeId,
                            targetAssetId,
                            req.getDepartment().getId(),
                            payload.notes() != null && !payload.notes().isBlank()
                                    ? "[" + req.getRequestNumber() + "] " + payload.notes().trim()
                                    : "Allocated for " + req.getRequestNumber()),
                    actor);
        }

        LicenseAllocation allocation = allocationRepository.findWithDetailsById(allocatedResp.id())
                .orElseThrow(() -> new ResourceNotFoundException("Created allocation not found"));

        SoftwareComplianceService.EvaluationResult eval =
                complianceService.evaluate(req.getAsset(), req.getSoftwareProduct(), allocation);

        String prev = req.getStatus().name();
        req.recordLicenseAllocated(allocation, payload.activationRequired(), eval.status());
        SoftwareRequest saved = requestRepository.saveAndFlush(req);

        recordHistory(saved, actor, "LICENSE_ALLOCATED", prev, saved.getStatus().name(),
                "Allocated license " + license.getLicenseCode() + " (" + payload.allocationTargetType()
                        + (payload.activationRequired() ? ", activation pending)" : ", compliance=" + eval.status() + ")"));
        activityService.record("SOFTWARE_REQUEST_LICENSE_ALLOCATED", ActivityScope.ASSET, "SOFTWARE_REQUEST",
                saved.getId(), saved.getRequestNumber(), saved.getRequesterSubjectId(),
                "Allocated " + license.getLicenseCode() + " for " + saved.getRequestNumber());
        auditPublisher.publishChange("SOFTWARE_REQUEST", saved.getId(), saved.getRequestNumber(),
                "SOFTWARE_LICENSE_ALLOCATED", saved.getEmployee() != null ? saved.getEmployee().getEmployeeCode() : null,
                AuditResult.SUCCESS, payload.notes(),
                Map.of("status", prev),
                Map.of("status", saved.getStatus().name(), "licenseCode", license.getLicenseCode(), "complianceStatus", eval.status().name()),
                Map.of("assetTag", req.getAsset().getAssetTag(), "allocationTargetType", payload.allocationTargetType().name()));
        return SoftwareRequestResponse.from(saved);
    }

    @Transactional
    public SoftwareRequestResponse recordActivation(
            Long requestId,
            RecordActivationPayload payload,
            Authentication auth) {
        SoftwareRequest req = requireWithDetails(requestId);
        String caller = SecuritySubjectUtils.requireSubject(auth);
        assertAssignedTechnicianOrAdmin(req, caller, auth);

        if (req.getStatus() != SoftwareRequestStatus.ACTIVATION_PENDING
                && req.getStatus() != SoftwareRequestStatus.LICENSE_ALLOCATED) {
            throw new ResourceConflictException(
                    "ACTIVATION_STAGE_INVALID",
                    "Activation can only be recorded when status is ACTIVATION_PENDING.");
        }

        SoftwareComplianceService.EvaluationResult eval =
                complianceService.evaluate(req.getAsset(), req.getSoftwareProduct(), req.getLicenseAllocation());
        InstallationComplianceStatus effectiveCompliance =
                payload.activationStatus() == LicenseActivationStatus.ACTIVATION_FAILED
                        ? InstallationComplianceStatus.REVIEW_REQUIRED
                        : eval.status();

        String prev = req.getStatus().name();
        req.recordActivation(caller, payload.activationStatus(), payload.notes(), effectiveCompliance);
        SoftwareRequest saved = requestRepository.saveAndFlush(req);

        recordHistory(saved, caller, "ACTIVATION_" + payload.activationStatus().name(),
                prev, saved.getStatus().name(), payload.notes());
        activityService.record("SOFTWARE_REQUEST_ACTIVATION", ActivityScope.ASSET, "SOFTWARE_REQUEST",
                saved.getId(), saved.getRequestNumber(), saved.getRequesterSubjectId(),
                "Activation " + payload.activationStatus() + " for " + saved.getRequestNumber());
        auditPublisher.publishChange("SOFTWARE_REQUEST", saved.getId(), saved.getRequestNumber(),
                "SOFTWARE_ACTIVATION_" + payload.activationStatus().name(),
                saved.getEmployee() != null ? saved.getEmployee().getEmployeeCode() : null,
                payload.activationStatus() == LicenseActivationStatus.ACTIVATION_FAILED ? AuditResult.FAILED : AuditResult.SUCCESS,
                payload.notes(),
                Map.of("status", prev),
                Map.of("status", saved.getStatus().name(), "complianceStatus", effectiveCompliance.name()),
                Map.of("assetTag", req.getAsset().getAssetTag()));
        return SoftwareRequestResponse.from(saved);
    }

    @Transactional
    public SoftwareRequestResponse refreshCompliance(Long requestId, String actor) {
        SoftwareRequest req = requireWithDetails(requestId);
        SoftwareComplianceService.EvaluationResult eval =
                complianceService.evaluate(req.getAsset(), req.getSoftwareProduct(), req.getLicenseAllocation());
        String prev = req.getStatus().name();
        req.applyComplianceRefresh(eval.status());
        SoftwareRequest saved = requestRepository.saveAndFlush(req);
        recordHistory(saved, actor, "COMPLIANCE_RECHECK", prev, saved.getStatus().name(),
                "Compliance=" + eval.status() + (eval.reason() != null ? " · " + eval.reason() : ""));
        auditPublisher.publishChange("SOFTWARE_REQUEST", saved.getId(), saved.getRequestNumber(),
                "SOFTWARE_COMPLIANCE_EVALUATED",
                saved.getEmployee() != null ? saved.getEmployee().getEmployeeCode() : null,
                AuditResult.SUCCESS,
                eval.reason(),
                Map.of("status", prev),
                Map.of("status", saved.getStatus().name(), "complianceStatus", eval.status().name()),
                Map.of("assetTag", saved.getAsset().getAssetTag()));
        return SoftwareRequestResponse.from(saved);
    }

    @Transactional
    public SoftwareRequestResponse confirmWorking(
            Long requestId,
            ConfirmSoftwareRequestPayload payload,
            Authentication auth) {
        SoftwareRequest req = requireWithDetails(requestId);
        String caller = SecuritySubjectUtils.requireSubject(auth);
        if (!caller.equals(req.getRequesterSubjectId())) {
            throw new ForbiddenOperationException(
                    "CONFIRM_NOT_OWNER",
                    "Only the requesting employee may confirm that the software is working.");
        }
        if (req.getStatus() != SoftwareRequestStatus.AWAITING_EMPLOYEE_CONFIRMATION) {
            throw new ResourceConflictException(
                    "CONFIRM_STAGE_INVALID",
                    "Request can only be confirmed when status is AWAITING_EMPLOYEE_CONFIRMATION.");
        }
        String prev = req.getStatus().name();
        req.confirmWorking(caller, payload != null ? payload.comments() : null);
        SoftwareRequest saved = requestRepository.saveAndFlush(req);

        recordHistory(saved, caller, "EMPLOYEE_CONFIRMED_WORKING", prev, saved.getStatus().name(),
                payload != null ? payload.comments() : "Confirmed working");
        activityService.record("SOFTWARE_REQUEST_COMPLETED", ActivityScope.CUSTODIAN, "SOFTWARE_REQUEST",
                saved.getId(), saved.getRequestNumber(), caller,
                "Completed software request " + saved.getRequestNumber());
        auditPublisher.publishChange("SOFTWARE_REQUEST", saved.getId(), saved.getRequestNumber(),
                "SOFTWARE_REQUEST_COMPLETED", saved.getEmployee() != null ? saved.getEmployee().getEmployeeCode() : null,
                AuditResult.SUCCESS, payload != null ? payload.comments() : "Confirmed working",
                Map.of("status", prev), Map.of("status", saved.getStatus().name()),
                Map.of("assetTag", saved.getAsset().getAssetTag()));
        return SoftwareRequestResponse.from(saved);
    }

    @Transactional
    public SoftwareRequestResponse reportProblem(
            Long requestId,
            ReportSoftwareProblemPayload payload,
            Authentication auth) {
        SoftwareRequest req = requireWithDetails(requestId);
        String caller = SecuritySubjectUtils.requireSubject(auth);
        if (!caller.equals(req.getRequesterSubjectId())) {
            throw new ForbiddenOperationException(
                    "REPORT_NOT_OWNER",
                    "Only the requesting employee may report a problem on this request.");
        }
        if (req.getStatus() != SoftwareRequestStatus.AWAITING_EMPLOYEE_CONFIRMATION) {
            throw new ResourceConflictException(
                    "REPORT_STAGE_INVALID",
                    "Problems can only be reported when awaiting confirmation.");
        }
        String prev = req.getStatus().name();
        req.reportProblem(payload.reason());
        SoftwareRequest saved = requestRepository.saveAndFlush(req);

        recordHistory(saved, caller, "EMPLOYEE_REPORTED_PROBLEM", prev, saved.getStatus().name(), payload.reason());
        activityService.record("SOFTWARE_REQUEST_PROBLEM_REPORTED", ActivityScope.CUSTODIAN, "SOFTWARE_REQUEST",
                saved.getId(), saved.getRequestNumber(), caller,
                "Problem reported on " + saved.getRequestNumber() + ": " + payload.reason().trim());
        auditPublisher.publishChange("SOFTWARE_REQUEST", saved.getId(), saved.getRequestNumber(),
                "SOFTWARE_REQUEST_PROBLEM_REPORTED", saved.getEmployee() != null ? saved.getEmployee().getEmployeeCode() : null,
                AuditResult.FAILED, payload.reason(),
                Map.of("status", prev), Map.of("status", saved.getStatus().name()),
                Map.of("assetTag", saved.getAsset().getAssetTag()));
        return SoftwareRequestResponse.from(saved);
    }

    @Transactional
    public SoftwareRequestResponse cancel(Long requestId, CancelSoftwareRequestPayload payload, Authentication auth) {
        SoftwareRequest req = requireWithDetails(requestId);
        String caller = SecuritySubjectUtils.requireSubject(auth);
        List<String> roles = SecuritySubjectUtils.extractRoleNames(auth);
        boolean privileged = roles.contains(CommonRoles.ASSET_OFFICER) || roles.contains(CommonRoles.SYSTEM_ADMIN);
        if (!privileged && !caller.equals(req.getRequesterSubjectId())) {
            throw new ForbiddenOperationException(
                    "ACCESS_DENIED",
                    "Only the requester, an Asset Officer, or a System Administrator can cancel this software request.");
        }
        if (CLOSED_STATUSES.contains(req.getStatus())) {
            throw new ResourceConflictException("ALREADY_CLOSED", "Request is already closed.");
        }
        if (req.getLicenseAllocation() != null
                && req.getLicenseAllocation().getStatus() == LicenseAllocationStatus.ACTIVE) {
            throw new ResourceConflictException(
                    "ACTIVE_ALLOCATION_EXISTS",
                    "Release the active license allocation before cancelling this software request.");
        }
        if (reservationService != null
                && req.getLicenseReservation() != null
                && req.getLicenseReservation().getStatus() == LicenseReservationStatus.RESERVED) {
            reservationService.release(
                    req.getLicenseReservation().getId(),
                    "Released on request cancellation: " + payload.reason().trim(),
                    caller);
        }
        String prev = req.getStatus().name();
        req.cancel(caller, payload.reason());
        SoftwareRequest saved = requestRepository.saveAndFlush(req);
        recordHistory(saved, caller, "CANCEL_SOFTWARE_REQUEST", prev, saved.getStatus().name(), payload.reason());
        activityService.record("CANCEL_SOFTWARE_REQUEST", ActivityScope.ASSET, "SOFTWARE_REQUEST",
                saved.getId(), saved.getRequestNumber(), saved.getRequesterSubjectId(),
                "Cancelled " + saved.getRequestNumber() + ": " + payload.reason().trim());
        auditPublisher.publishChange("SOFTWARE_REQUEST", saved.getId(), saved.getRequestNumber(),
                "CANCEL_SOFTWARE_REQUEST", saved.getEmployee() != null ? saved.getEmployee().getEmployeeCode() : null,
                AuditResult.SUCCESS, payload.reason(),
                Map.of("status", prev), Map.of("status", saved.getStatus().name()),
                Map.of("assetTag", saved.getAsset().getAssetTag()));
        return SoftwareRequestResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<SoftwareRequestResponse> search(
            SoftwareRequestStatus status,
            InstallationTaskStatus taskStatus,
            Long departmentId,
            String requesterSubjectId,
            String assignedTechnicianSubjectId,
            Pageable pageable,
            Authentication auth) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String caller = SecuritySubjectUtils.requireSubject(auth);
        List<String> roles = SecuritySubjectUtils.extractRoleNames(auth);
        boolean custodianOnly = AssetService.isCustodianOnly(auth);
        boolean techOnly = roles.contains(CommonRoles.WORKSHOP_TECHNICIAN)
                && !roles.contains(CommonRoles.SYSTEM_ADMIN)
                && !roles.contains(CommonRoles.ASSET_OFFICER)
                && !roles.contains(CommonRoles.AUDITOR)
                && !roles.contains(CommonRoles.AUTHORIZED_MANAGER);

        Specification<SoftwareRequest> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (taskStatus != null) {
                predicates.add(cb.equal(root.get("installationTaskStatus"), taskStatus));
            }
            if (departmentId != null) {
                predicates.add(cb.equal(root.get("department").get("id"), departmentId));
            }
            if (custodianOnly) {
                predicates.add(cb.equal(root.get("requesterSubjectId"), caller));
            } else if (requesterSubjectId != null && !requesterSubjectId.isBlank()) {
                predicates.add(cb.equal(root.get("requesterSubjectId"), requesterSubjectId.trim()));
            }
            if (techOnly) {
                predicates.add(cb.equal(root.get("assignedTechnicianSubjectId"), caller));
            } else if (assignedTechnicianSubjectId != null && !assignedTechnicianSubjectId.isBlank()) {
                predicates.add(cb.equal(root.get("assignedTechnicianSubjectId"), assignedTechnicianSubjectId.trim()));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(requestRepository.findAll(spec, validated).map(SoftwareRequestResponse::from));
    }

    @Transactional(readOnly = true)
    public SoftwareRequestResponse getById(Long requestId, Authentication auth) {
        SoftwareRequest req = requireWithDetails(requestId);
        assertCanView(req, auth);
        return SoftwareRequestResponse.from(req);
    }

    @Transactional(readOnly = true)
    public List<SoftwareRequestHistoryResponse> getHistory(Long requestId, Authentication auth) {
        SoftwareRequest req = requireWithDetails(requestId);
        assertCanView(req, auth);
        return historyRepository.findBySoftwareRequestIdOrderByOccurredAtAscIdAsc(requestId).stream()
                .map(SoftwareRequestHistoryResponse::from)
                .toList();
    }

    private PreliminaryLicenseCheckResponse evaluatePreliminaryAvailability(SoftwareRequest req) {
        SoftwareProduct product = req.getSoftwareProduct();
        if (!product.isLicenseRequired()) {
            return new PreliminaryLicenseCheckResponse(
                    req.getId(), false, PreliminaryLicenseStatus.NOT_REQUIRED, 0, 0,
                    "No license required for " + product.getName() + ".");
        }
        List<SoftwareLicense> candidates = licenseRepository.findAllByStatusNot(SoftwareLicenseStatus.RETIRED).stream()
                .filter(l -> l.getSoftwareProduct().getId().equals(product.getId()))
                .filter(l -> {
                    SoftwareLicenseStatus eff = l.getEffectiveStatus();
                    return eff == SoftwareLicenseStatus.ACTIVE || eff == SoftwareLicenseStatus.EXPIRING_SOON;
                })
                .filter(l -> l.getAvailableQuantity() > 0)
                .toList();
        int totalSeats = candidates.stream().mapToInt(SoftwareLicense::getAvailableQuantity).sum();
        if (totalSeats > 0) {
            return new PreliminaryLicenseCheckResponse(
                    req.getId(), true, PreliminaryLicenseStatus.AVAILABLE, candidates.size(), totalSeats,
                    totalSeats + " seat(s) available across " + candidates.size() + " valid entitlement(s) (not reserved).");
        }
        return new PreliminaryLicenseCheckResponse(
                req.getId(), true, PreliminaryLicenseStatus.UNAVAILABLE, 0, 0,
                "No valid license entitlement with available seats found for " + product.getName() + ".");
    }

    private SoftwareRequest requireWithDetails(Long id) {
        return requestRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Software request not found: " + id));
    }

    private void assertCanView(SoftwareRequest req, Authentication auth) {
        String caller = SecuritySubjectUtils.requireSubject(auth);
        List<String> roles = SecuritySubjectUtils.extractRoleNames(auth);
        if (roles.contains(CommonRoles.SYSTEM_ADMIN)
                || roles.contains(CommonRoles.ASSET_OFFICER)
                || roles.contains(CommonRoles.AUDITOR)
                || roles.contains(CommonRoles.AUTHORIZED_MANAGER)) {
            return;
        }
        if (caller.equals(req.getRequesterSubjectId())
                || caller.equals(req.getAssignedTechnicianSubjectId())) {
            return;
        }
        throw new ForbiddenOperationException("ACCESS_DENIED", "You are not authorized to view this software request.");
    }

    private void assertAssignedTechnicianOrAdmin(SoftwareRequest req, String caller, Authentication auth) {
        List<String> roles = SecuritySubjectUtils.extractRoleNames(auth);
        if (roles.contains(CommonRoles.SYSTEM_ADMIN)) {
            return;
        }
        if (req.getAssignedTechnicianSubjectId() == null || !caller.equals(req.getAssignedTechnicianSubjectId())) {
            throw new ForbiddenOperationException(
                    "TASK_NOT_ASSIGNED_TO_CALLER",
                    "Only the assigned Workshop Technician can execute this installation task.");
        }
    }

    private void recordHistory(
            SoftwareRequest req,
            String actor,
            String action,
            String previousStatus,
            String newStatus,
            String remarks) {
        historyRepository.saveAndFlush(
                SoftwareRequestHistory.record(req, actor, action, previousStatus, newStatus, remarks));
    }
}

