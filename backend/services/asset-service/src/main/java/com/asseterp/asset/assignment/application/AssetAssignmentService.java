package com.asseterp.asset.assignment.application;

import com.asseterp.asset.asset.application.AssetService;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.api.dto.AssetAssignmentResponse;
import com.asseterp.asset.assignment.api.dto.AssignmentPolicyDtos.CustodianAssignmentSummaryResponse;
import com.asseterp.asset.assignment.api.dto.CreateAssignmentRequest;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentLimitException;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.department.application.DepartmentService;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.application.CustodianEligibilityValidator;
import com.asseterp.asset.software.application.SoftwareComplianceService;
import com.asseterp.asset.transfer.application.AssetTransferService;
import com.asseterp.asset.user.application.UserAccountSyncService;
import com.asseterp.asset.user.domain.UserAccount;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AssetAssignmentService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "assignedAt", "confirmedAt", "status", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "assignedAt").and(Sort.by(Sort.Direction.DESC, "id"));
    private static final List<AssignmentStatus> OPEN_STATUSES =
            List.of(AssignmentStatus.PENDING_CONFIRMATION, AssignmentStatus.ACTIVE);

    private final AssetAssignmentRepository assignmentRepository;
    private final AssetRepository assetRepository;
    private final DepartmentService departmentService;
    private final UserAccountSyncService userAccountSyncService;
    private final CustodianEligibilityValidator custodianEligibilityValidator;
    private final AuditPublisher auditPublisher;
    private SoftwareComplianceService complianceService;
    private AssignmentPolicyService policyService;
    private AssetTransferService transferService;

    @Autowired(required = false)
    public void setComplianceService(SoftwareComplianceService complianceService) {
        this.complianceService = complianceService;
    }

    @Autowired(required = false)
    public void setPolicyService(AssignmentPolicyService policyService) {
        this.policyService = policyService;
    }

    @Autowired(required = false)
    public void setTransferService(AssetTransferService transferService) {
        this.transferService = transferService;
    }

    public AssetAssignmentService(
            AssetAssignmentRepository assignmentRepository,
            AssetRepository assetRepository,
            DepartmentService departmentService,
            UserAccountSyncService userAccountSyncService,
            CustodianEligibilityValidator custodianEligibilityValidator,
            AuditPublisher auditPublisher) {
        this.assignmentRepository = assignmentRepository;
        this.assetRepository = assetRepository;
        this.departmentService = departmentService;
        this.userAccountSyncService = userAccountSyncService;
        this.custodianEligibilityValidator = custodianEligibilityValidator;
        this.auditPublisher = auditPublisher;
    }

    @Transactional
    public AssetAssignmentResponse create(CreateAssignmentRequest request, String actorSubjectId) {
        Asset asset = assetRepository.findByIdForUpdate(request.assetId())
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + request.assetId()));

        if (asset.getStatus() != AssetStatus.AVAILABLE && asset.getStatus() != AssetStatus.REGISTERED) {
            throw new ResourceConflictException(
                    "ASSET_NOT_ASSIGNABLE",
                    "Asset with status " + asset.getStatus() + " cannot be assigned.");
        }

        if (assignmentRepository.existsByAssetIdAndStatusIn(asset.getId(), OPEN_STATUSES)) {
            throw new ResourceConflictException(
                    "ASSET_ALREADY_ASSIGNED",
                    "Asset already has a pending or active assignment.");
        }

        Department department = departmentService.requireDepartment(request.departmentId());
        String cleanCustodianSubject = request.custodianSubjectId().trim();
        custodianEligibilityValidator.requireEligibleCustodianForDepartment(department, cleanCustodianSubject);
        UserAccount custodianUser = userAccountSyncService.findBySubject(cleanCustodianSubject).orElse(null);

        Optional<AssignmentLimitException> usedException = policyService != null
                ? policyService.validateAndResolveException(cleanCustodianSubject, asset, request.exceptionRequestId())
                : Optional.empty();
        try {
            AssetAssignment saved = assignmentRepository.saveAndFlush(AssetAssignment.createPending(
                    asset,
                    department,
                    cleanCustodianSubject,
                    custodianUser,
                    actorSubjectId));

            asset.transitionStatus(AssetStatus.ASSIGNED);
            assetRepository.saveAndFlush(asset);

            if (usedException.isPresent() && policyService != null) {
                policyService.markExceptionConsumed(usedException.get(), saved.getId());
            }

            if (complianceService != null) {
                complianceService.recalculateForAsset(
                        asset.getId(),
                        "Asset assigned to custodian " + saved.getCustodianSubjectId());
            }

            Map<String, Object> auditDetails = new LinkedHashMap<>();
            auditDetails.put("assetId", asset.getId());
            auditDetails.put("departmentId", department.getId());
            auditDetails.put("custodianSubjectId", saved.getCustodianSubjectId());
            usedException.ifPresent(ex -> auditDetails.put("exceptionReference", ex.getExceptionReference()));

            auditPublisher.publish("ASSET_ASSIGNMENT", saved.getId(), "CREATE_ASSIGNMENT", auditDetails);

            return AssetAssignmentResponse.from(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "ASSET_ALREADY_ASSIGNED",
                    "Asset already has a pending or active assignment.");
        }
    }

    @Transactional
    public AssetAssignmentResponse confirm(Long assignmentId, Authentication authentication) {
        AssetAssignment assignment = assignmentRepository.findWithDetailsById(assignmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Assignment not found: " + assignmentId));

        String callerSubject = SecuritySubjectUtils.requireSubject(authentication);
        if (!callerSubject.equals(assignment.getCustodianSubjectId())) {
            throw new ForbiddenOperationException(
                    "ASSIGNMENT_NOT_OWNED",
                    "Only the assigned custodian may confirm receipt of this assignment.");
        }

        if (assignment.getStatus() != AssignmentStatus.PENDING_CONFIRMATION) {
            throw new ResourceConflictException(
                    "ASSIGNMENT_NOT_PENDING",
                    "Only PENDING_CONFIRMATION assignments can be confirmed.");
        }

        // Transfer-linked destination assignments must finalize through AssetTransferService
        // so the previous ACTIVE assignment is ended atomically before activating custody.
        if (assignment.getTransferRequestId() != null) {
            if (transferService == null) {
                throw new ResourceConflictException(
                        "TRANSFER_CONFIRMATION_REQUIRED",
                        "Confirm this custody handover through the incoming transfer receipt workflow.");
            }
            transferService.confirmReceipt(assignment.getTransferRequestId(), authentication);
            AssetAssignment refreshed = assignmentRepository.findWithDetailsById(assignmentId)
                    .orElse(assignment);
            return AssetAssignmentResponse.from(refreshed);
        }

        Asset asset = assignment.getAsset();
        if (asset.getStatus() == AssetStatus.DISPOSED || asset.getStatus() == AssetStatus.PENDING_DISPOSAL) {
            throw new ResourceConflictException(
                    "ASSET_NOT_ASSIGNABLE",
                    "Asset with status " + asset.getStatus() + " cannot have assignment confirmed.");
        }

        assignment.confirmReceipt();
        AssetAssignment saved = assignmentRepository.saveAndFlush(assignment);

        if (asset.getStatus() == AssetStatus.AVAILABLE || asset.getStatus() == AssetStatus.REGISTERED) {
            asset.transitionStatus(AssetStatus.ASSIGNED);
            assetRepository.saveAndFlush(asset);
        }

        if (complianceService != null) {
            complianceService.recalculateForAsset(
                    asset.getId(),
                    "Assignment confirmed by custodian " + callerSubject);
        }

        auditPublisher.publish("ASSET_ASSIGNMENT", saved.getId(), "CONFIRM_ASSIGNMENT",
                Map.of("assetId", asset.getId(), "custodianSubjectId", callerSubject));

        return AssetAssignmentResponse.from(saved);
    }

    @Transactional
    public AssetAssignmentResponse endAssignment(Long assignmentId, String reason) {
        AssetAssignment assignment = assignmentRepository.findWithDetailsById(assignmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Assignment not found: " + assignmentId));

        if (assignment.getStatus() == AssignmentStatus.ENDED) {
            throw new ResourceConflictException(
                    "ASSIGNMENT_ALREADY_ENDED",
                    "Assignment has already ended.");
        }

        assignment.end(reason);
        AssetAssignment saved = assignmentRepository.saveAndFlush(assignment);

        Asset asset = saved.getAsset();
        if (asset.getStatus() == AssetStatus.ASSIGNED) {
            asset.transitionStatus(AssetStatus.AVAILABLE);
            assetRepository.saveAndFlush(asset);
        }

        if (complianceService != null) {
            complianceService.recalculateForAsset(
                    asset.getId(),
                    "Assignment ended: " + (saved.getEndReason() != null ? saved.getEndReason() : "no reason"));
        }

        auditPublisher.publish("ASSET_ASSIGNMENT", saved.getId(), "END_ASSIGNMENT",
                Map.of("assetId", asset.getId(), "reason", saved.getEndReason() != null ? saved.getEndReason() : ""));

        return AssetAssignmentResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<AssetAssignmentResponse> search(
            Long assetId,
            Long departmentId,
            String custodianSubjectId,
            AssignmentStatus status,
            Pageable pageable) {
        return search(assetId, departmentId, custodianSubjectId, status, pageable, null);
    }

    @Transactional(readOnly = true)
    public PageResponse<AssetAssignmentResponse> search(
            Long assetId,
            Long departmentId,
            String custodianSubjectId,
            AssignmentStatus status,
            Pageable pageable,
            Authentication authentication) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String cleanCustodian = custodianSubjectId != null && !custodianSubjectId.isBlank()
                ? custodianSubjectId.trim() : null;
        if (AssetService.isCustodianOnly(authentication)) {
            cleanCustodian = SecuritySubjectUtils.requireSubject(authentication);
        }
        return PageResponse.from(assignmentRepository
                .search(assetId, departmentId, cleanCustodian, status, validated)
                .map(AssetAssignmentResponse::from));
    }

    @Transactional(readOnly = true)
    public PageResponse<AssetAssignmentResponse> listMyHistory(
            AssignmentStatus status,
            Pageable pageable,
            Authentication authentication) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String callerSubject = SecuritySubjectUtils.requireSubject(authentication);
        return PageResponse.from(assignmentRepository
                .search(null, null, callerSubject, status, validated)
                .map(AssetAssignmentResponse::from));
    }

    @Transactional(readOnly = true)
    public List<AssetAssignmentResponse> listMyPending(Authentication authentication) {
        String callerSubject = SecuritySubjectUtils.requireSubject(authentication);
        return assignmentRepository
                .findByCustodianSubjectIdAndStatusOrderByAssignedAtDesc(
                        callerSubject, AssignmentStatus.PENDING_CONFIRMATION)
                .stream()
                .map(AssetAssignmentResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public CustodianAssignmentSummaryResponse getCustodianSummary(
            String custodianSubjectId,
            Authentication authentication) {
        if (policyService == null) {
            throw new IllegalStateException("AssignmentPolicyService is not configured.");
        }
        return policyService.getCustodianSummary(custodianSubjectId, authentication);
    }

    @Transactional(readOnly = true)
    public PageResponse<AssetAssignmentResponse> listForAsset(Long assetId, Pageable pageable, Authentication authentication) {
        Asset asset = assetRepository.findById(assetId)
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + assetId));
        if (AssetService.isCustodianOnly(authentication)) {
            String subject = SecuritySubjectUtils.requireSubject(authentication);
            AssetAssignment current = assignmentRepository
                    .findFirstByAssetIdAndStatusIn(asset.getId(), OPEN_STATUSES)
                    .orElse(null);
            if (current == null || !subject.equals(current.getCustodianSubjectId())) {
                throw new ForbiddenOperationException("You can only view assignment history for assets assigned to you.");
            }
        }
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        return PageResponse.from(assignmentRepository
                .findByAssetIdOrderByAssignedAtDesc(assetId, validated)
                .map(AssetAssignmentResponse::from));
    }
}

