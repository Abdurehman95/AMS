package com.asseterp.asset.transfer.application;

import com.asseterp.asset.asset.application.AssetService;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.config.IdentifierConfig;
import com.asseterp.asset.department.application.DepartmentService;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.application.CustodianEligibilityValidator;
import com.asseterp.asset.location.application.LocationService;
import com.asseterp.asset.location.domain.Location;
import com.asseterp.asset.location.api.dto.LocationDtos.MoveAssetLocationRequest;
import com.asseterp.asset.software.application.SoftwareComplianceService;
import com.asseterp.asset.transfer.api.dto.AssetTransferHistoryResponse;
import com.asseterp.asset.transfer.api.dto.AssetTransferResponse;
import com.asseterp.asset.transfer.api.dto.ConfirmTransferReceiptRequest;
import com.asseterp.asset.transfer.api.dto.SubmitTransferRequest;
import com.asseterp.asset.transfer.api.dto.TransferDecisionRequest;
import com.asseterp.asset.transfer.domain.AssetTransferHistory;
import com.asseterp.asset.transfer.domain.AssetTransferRequest;
import com.asseterp.asset.transfer.domain.TransferStatus;
import com.asseterp.asset.transfer.persistence.AssetTransferHistoryRepository;
import com.asseterp.asset.transfer.persistence.AssetTransferRequestRepository;
import com.asseterp.asset.user.application.UserAccountSyncService;
import com.asseterp.asset.user.domain.UserAccount;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.CommonRoles;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AssetTransferService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "requestedAt", "status", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "requestedAt").and(Sort.by(Sort.Direction.DESC, "id"));
    private static final List<TransferStatus> OPEN_TRANSFER_STATUSES = List.of(
            TransferStatus.PENDING_APPROVAL,
            TransferStatus.APPROVED,
            TransferStatus.PROCESSED,
            TransferStatus.AWAITING_RECEIPT);
    private static final List<TransferStatus> AWAITING_RECEIPT_STATUSES = List.of(
            TransferStatus.AWAITING_RECEIPT,
            TransferStatus.PROCESSED);

    private final AssetTransferRequestRepository transferRepository;
    private final AssetRepository assetRepository;
    private final AssetAssignmentRepository assignmentRepository;
    private final DepartmentService departmentService;
    private final UserAccountSyncService userAccountSyncService;
    private final CustodianEligibilityValidator custodianEligibilityValidator;
    private final AuditPublisher auditPublisher;
    private final BusinessIdentifierGenerator identifierGenerator;
    private SoftwareComplianceService complianceService;
    private AssetTransferHistoryRepository historyRepository;
    private LocationService locationService;

    @Autowired(required = false)
    public void setComplianceService(SoftwareComplianceService complianceService) {
        this.complianceService = complianceService;
    }

    @Autowired(required = false)
    public void setHistoryRepository(AssetTransferHistoryRepository historyRepository) {
        this.historyRepository = historyRepository;
    }

    @Autowired(required = false)
    public void setLocationService(LocationService locationService) {
        this.locationService = locationService;
    }

    public AssetTransferService(
            AssetTransferRequestRepository transferRepository,
            AssetRepository assetRepository,
            AssetAssignmentRepository assignmentRepository,
            DepartmentService departmentService,
            UserAccountSyncService userAccountSyncService,
            CustodianEligibilityValidator custodianEligibilityValidator,
            AuditPublisher auditPublisher,
            BusinessIdentifierGenerator identifierGenerator) {
        this.transferRepository = transferRepository;
        this.assetRepository = assetRepository;
        this.assignmentRepository = assignmentRepository;
        this.departmentService = departmentService;
        this.userAccountSyncService = userAccountSyncService;
        this.custodianEligibilityValidator = custodianEligibilityValidator;
        this.auditPublisher = auditPublisher;
        this.identifierGenerator = identifierGenerator;
    }

    @Transactional
    public AssetTransferResponse submit(SubmitTransferRequest request, Authentication authentication) {
        String callerSubject = SecuritySubjectUtils.requireSubject(authentication);

        Asset asset = assetRepository.findByIdForUpdate(request.assetId())
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + request.assetId()));

        ensureAssetTransferable(asset);

        AssetAssignment activeAssignment = assignmentRepository
                .findFirstByAssetIdAndStatusIn(asset.getId(), List.of(AssignmentStatus.ACTIVE))
                .orElseThrow(() -> new ResourceConflictException(
                        "NO_ACTIVE_ASSIGNMENT",
                        "Asset must have an ACTIVE assignment before a transfer can be requested."));

        if (AssetService.isCustodianOnly(authentication)
                && !callerSubject.equals(activeAssignment.getCustodianSubjectId())) {
            throw new ForbiddenOperationException(
                    "TRANSFER_NOT_OWNED",
                    "Department custodians may only submit transfer requests for assets assigned to them.");
        }

        if (transferRepository.existsByAssetIdAndStatusIn(asset.getId(), OPEN_TRANSFER_STATUSES)) {
            throw new ResourceConflictException(
                    "OPEN_TRANSFER_EXISTS",
                    "An open transfer request already exists for this asset.");
        }

        Department fromDept = activeAssignment.getDepartment();
        Department toDept = departmentService.requireDepartment(request.toDepartmentId());
        if (!toDept.isActive()) {
            throw new BusinessRuleException(
                    "DEPARTMENT_INACTIVE",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Destination department '" + toDept.getCode() + "' is inactive.");
        }
        if (fromDept.getId().equals(toDept.getId())) {
            throw new BusinessRuleException(
                    "TRANSFER_SAME_DEPARTMENT",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Destination department must differ from source department.");
        }
        String cleanToCustodian = request.toCustodianSubjectId().trim();
        if (cleanToCustodian.equals(activeAssignment.getCustodianSubjectId())) {
            throw new BusinessRuleException(
                    "TRANSFER_SAME_CUSTODIAN",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Destination custodian must differ from the current custodian.");
        }
        custodianEligibilityValidator.requireEligibleCustodianForDepartment(toDept, cleanToCustodian);

        String transferRef = identifierGenerator.nextId(
                IdentifierConfig.PREFIX_TRANSFER, IdentifierConfig.SEQ_TRANSFER);
        AssetTransferRequest draft = AssetTransferRequest.submit(
                transferRef,
                asset,
                fromDept,
                toDept,
                activeAssignment.getCustodianSubjectId(),
                cleanToCustodian,
                callerSubject,
                request.reason());
        draft.linkSourceAssignment(activeAssignment.getId(), resolveCurrentLocationName(asset), request.additionalNotes());
        AssetTransferRequest saved = transferRepository.saveAndFlush(draft);

        recordHistory(saved, callerSubject, "SUBMIT_TRANSFER", null, saved.getStatus().name(), request.reason());
        auditPublisher.publish("ASSET_TRANSFER", saved.getId(), "SUBMIT_TRANSFER",
                Map.of("transferReference", saved.getTransferReference(),
                        "assetId", asset.getId(),
                        "fromDepartmentId", fromDept.getId(),
                        "toDepartmentId", toDept.getId(),
                        "toCustodianSubjectId", saved.getToCustodianSubjectId()));

        return AssetTransferResponse.from(saved);
    }

    @Transactional
    public AssetTransferResponse decide(Long transferId, TransferDecisionRequest request, String managerSubjectId) {
        AssetTransferRequest transfer = requireTransfer(transferId);
        if (transfer.getStatus() != TransferStatus.PENDING_APPROVAL) {
            throw new ResourceConflictException(
                    "TRANSFER_NOT_PENDING_APPROVAL",
                    "Only PENDING_APPROVAL transfers can be approved or rejected.");
        }
        if (managerSubjectId.equals(transfer.getRequestedBySubjectId())) {
            throw new ForbiddenOperationException(
                    "SELF_APPROVAL_FORBIDDEN",
                    "A requester cannot approve or reject their own transfer request.");
        }
        if (Boolean.FALSE.equals(request.approved())
                && (request.notes() == null || request.notes().isBlank())) {
            throw new BusinessRuleException(
                    "DECISION_NOTES_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "Rejection notes are required when rejecting a transfer request.");
        }

        String prev = transfer.getStatus().name();
        if (Boolean.TRUE.equals(request.approved())) {
            transfer.approve(managerSubjectId, request.notes());
        } else {
            transfer.reject(managerSubjectId, request.notes());
        }
        AssetTransferRequest saved = transferRepository.saveAndFlush(transfer);

        String action = Boolean.TRUE.equals(request.approved()) ? "APPROVE_TRANSFER" : "REJECT_TRANSFER";
        recordHistory(saved, managerSubjectId, action, prev, saved.getStatus().name(), request.notes());
        auditPublisher.publish("ASSET_TRANSFER", saved.getId(), action,
                Map.of("assetId", saved.getAsset().getId(), "status", saved.getStatus().name()));

        return AssetTransferResponse.from(saved);
    }

    /**
     * Prepares an approved transfer for physical handover WITHOUT ending the previous custodian's
     * ACTIVE assignment, activating the destination assignment, or modifying actual asset location.
     */
    @Transactional
    public AssetTransferResponse process(Long transferId, String officerSubjectId) {
        AssetTransferRequest transfer = requireTransfer(transferId);
        if (transfer.getStatus() != TransferStatus.APPROVED) {
            throw new ResourceConflictException(
                    "TRANSFER_NOT_APPROVED",
                    "Only APPROVED transfers can be processed.");
        }

        Asset asset = assetRepository.findByIdForUpdate(transfer.getAsset().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + transfer.getAsset().getId()));
        ensureAssetTransferable(asset);

        AssetAssignment currentAssignment = assignmentRepository
                .findFirstByAssetIdAndStatusIn(asset.getId(), List.of(AssignmentStatus.ACTIVE))
                .orElseThrow(() -> new ResourceConflictException(
                        "NO_ACTIVE_ASSIGNMENT",
                        "Expected active assignment not found during transfer processing."));

        // Revalidate source assignment has not changed unexpectedly since request submission
        if (transfer.getSourceAssignmentId() != null
                && !transfer.getSourceAssignmentId().equals(currentAssignment.getId())) {
            throw new ResourceConflictException(
                    "SOURCE_ASSIGNMENT_CHANGED",
                    "The asset's active assignment has changed since this transfer was requested.");
        }
        if (transfer.getFromCustodianSubjectId() != null
                && !transfer.getFromCustodianSubjectId().equals(currentAssignment.getCustodianSubjectId())) {
            throw new ResourceConflictException(
                    "SOURCE_CUSTODIAN_CHANGED",
                    "The asset's active custodian no longer matches the transfer request.");
        }
        if (!transfer.getFromDepartment().getId().equals(currentAssignment.getDepartment().getId())) {
            throw new ResourceConflictException(
                    "SOURCE_DEPARTMENT_CHANGED",
                    "The asset's active department no longer matches the transfer request.");
        }

        if (assignmentRepository.existsByAssetIdAndStatusIn(asset.getId(), List.of(AssignmentStatus.PENDING_CONFIRMATION))) {
            throw new ResourceConflictException(
                    "PENDING_ASSIGNMENT_EXISTS",
                    "A pending destination assignment already exists for this asset.");
        }

        Department destinationDept = departmentService.requireDepartment(transfer.getToDepartment().getId());
        if (!destinationDept.isActive()) {
            throw new BusinessRuleException(
                    "DEPARTMENT_INACTIVE",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Destination department '" + destinationDept.getCode() + "' is inactive.");
        }
        custodianEligibilityValidator.requireEligibleCustodianForDepartment(
                destinationDept,
                transfer.getToCustodianSubjectId());
        UserAccount toCustodianUser = userAccountSyncService
                .findBySubject(transfer.getToCustodianSubjectId()).orElse(null);

        // Create PENDING_CONFIRMATION destination assignment while keeping currentAssignment ACTIVE.
        AssetAssignment pendingAssignment = AssetAssignment.createPending(
                asset,
                destinationDept,
                transfer.getToCustodianSubjectId(),
                toCustodianUser,
                officerSubjectId);
        pendingAssignment.linkTransferRequest(transfer.getId());
        AssetAssignment savedPending = assignmentRepository.saveAndFlush(pendingAssignment);

        String prev = transfer.getStatus().name();
        transfer.markAwaitingReceipt(officerSubjectId, savedPending.getId());
        AssetTransferRequest saved = transferRepository.saveAndFlush(transfer);

        recordHistory(saved, officerSubjectId, "PROCESS_TRANSFER", prev, saved.getStatus().name(),
                "Prepared transfer; previous assignment remains ACTIVE and pending assignment #"
                        + savedPending.getId() + " awaits receipt confirmation.");
        auditPublisher.publish("ASSET_TRANSFER", saved.getId(), "PROCESS_TRANSFER",
                Map.of("assetId", asset.getId(),
                        "toDepartmentId", destinationDept.getId(),
                        "toCustodianSubjectId", saved.getToCustodianSubjectId(),
                        "pendingAssignmentId", savedPending.getId()));

        return AssetTransferResponse.from(saved);
    }

    @Transactional
    public AssetTransferResponse confirmReceipt(Long transferId, Authentication authentication) {
        return confirmReceipt(transferId, null, authentication);
    }

    /**
     * Atomically finalizes physical handover when the destination custodian confirms receipt:
     * ends the previous ACTIVE assignment, activates the PENDING_CONFIRMATION destination assignment,
     * updates physical location ONLY when explicitly confirmed, and recalculates software compliance.
     */
    @Transactional
    public AssetTransferResponse confirmReceipt(
            Long transferId,
            ConfirmTransferReceiptRequest request,
            Authentication authentication) {
        String callerSubject = SecuritySubjectUtils.requireSubject(authentication);
        AssetTransferRequest transfer = requireTransfer(transferId);

        if (!callerSubject.equals(transfer.getToCustodianSubjectId())) {
            throw new ForbiddenOperationException(
                    "TRANSFER_RECEIPT_NOT_OWNED",
                    "Only the destination custodian may confirm transfer receipt.");
        }

        // Idempotent receipt confirmation
        if (transfer.getStatus() == TransferStatus.RECEIVED
                && callerSubject.equals(transfer.getReceivedBySubjectId())) {
            return AssetTransferResponse.from(transfer);
        }
        if (!AWAITING_RECEIPT_STATUSES.contains(transfer.getStatus())) {
            throw new ResourceConflictException(
                    "TRANSFER_NOT_AWAITING_RECEIPT",
                    "Only AWAITING_RECEIPT transfers can have receipt confirmed.");
        }

        Asset asset = assetRepository.findByIdForUpdate(transfer.getAsset().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + transfer.getAsset().getId()));
        ensureAssetTransferable(asset);

        Department destinationDept = departmentService.requireDepartment(transfer.getToDepartment().getId());
        if (!destinationDept.isActive()) {
            throw new BusinessRuleException(
                    "DEPARTMENT_INACTIVE",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Destination department '" + destinationDept.getCode() + "' is no longer active.");
        }
        custodianEligibilityValidator.requireEligibleCustodianForDepartment(
                destinationDept,
                transfer.getToCustodianSubjectId());

        AssetAssignment pendingAssignment = assignmentRepository
                .findFirstByAssetIdAndStatusIn(asset.getId(), List.of(AssignmentStatus.PENDING_CONFIRMATION))
                .orElseThrow(() -> new ResourceConflictException(
                        "PENDING_ASSIGNMENT_NOT_FOUND",
                        "Pending assignment for transfer was not found."));
        if (!callerSubject.equals(pendingAssignment.getCustodianSubjectId())) {
            throw new ForbiddenOperationException(
                    "PENDING_ASSIGNMENT_MISMATCH",
                    "Pending destination assignment does not belong to this custodian.");
        }

        // Atomically end the previous ACTIVE assignment (if still active — legacy PROCESSED rows may already be ended)
        AssetAssignment previousAssignment = assignmentRepository
                .findFirstByAssetIdAndStatusIn(asset.getId(), List.of(AssignmentStatus.ACTIVE))
                .orElse(null);
        if (previousAssignment != null) {
            if (transfer.getSourceAssignmentId() != null
                    && !transfer.getSourceAssignmentId().equals(previousAssignment.getId())) {
                throw new ResourceConflictException(
                        "SOURCE_ASSIGNMENT_CHANGED",
                        "Active assignment changed before handover confirmation.");
            }
            previousAssignment.end("Transferred via " + transfer.getTransferReference());
            assignmentRepository.saveAndFlush(previousAssignment);
        }

        // Activate destination assignment now that previous assignment is ENDED
        pendingAssignment.confirmReceipt();
        assignmentRepository.saveAndFlush(pendingAssignment);

        // Validate optional observed condition without mutating unrelated fields silently
        String normalizedCondition = null;
        if (request != null && request.observedCondition() != null && !request.observedCondition().isBlank()) {
            normalizedCondition = request.observedCondition().trim().toUpperCase(Locale.ROOT);
            try {
                AssetCondition.valueOf(normalizedCondition);
            } catch (IllegalArgumentException ex) {
                throw new BusinessRuleException(
                        "INVALID_CONDITION",
                        HttpStatus.BAD_REQUEST,
                        "Invalid observed asset condition: " + request.observedCondition());
            }
        }

        // Update physical location ONLY when destination location is explicitly confirmed
        Long confirmedLocationId = null;
        String confirmedLocationName = null;
        if (request != null && request.confirmedLocationId() != null && locationService != null) {
            Location loc = locationService.require(request.confirmedLocationId());
            locationService.moveAsset(
                    asset.getId(),
                    new MoveAssetLocationRequest(
                            request.confirmedLocationId(),
                            "Confirmed transfer handover " + transfer.getTransferReference(),
                            transfer.getId()),
                    authentication);
            confirmedLocationId = loc.getId();
            confirmedLocationName = loc.getName();
        }

        String prev = transfer.getStatus().name();
        transfer.markReceived(
                callerSubject,
                request != null ? request.receiptRemarks() : null,
                confirmedLocationId,
                confirmedLocationName,
                normalizedCondition);

        // Recalculate software license compliance AFTER the final assignment change; preserve handover on failure
        boolean queueComplianceRetry = false;
        if (complianceService != null) {
            try {
                complianceService.recalculateForAsset(
                        asset.getId(),
                        "Transfer receipt confirmed via " + transfer.getTransferReference());
                transfer.recordComplianceSync("RECALCULATED", null);
            } catch (RuntimeException ex) {
                transfer.recordComplianceSync("FAILED", ex.getMessage());
                queueComplianceRetry = true;
            }
        }

        AssetTransferRequest saved = transferRepository.saveAndFlush(transfer);

        if (queueComplianceRetry) {
            auditPublisher.publishDomainEvent(
                    "asset-service",
                    "ASSET_TRANSFER",
                    saved.getId(),
                    saved.getTransferReference(),
                    "ASSET_TRANSFER_COMPLIANCE_SYNC",
                    Map.of(
                            "transferId", saved.getId(),
                            "transferReference", saved.getTransferReference(),
                            "assetId", asset.getId(),
                            "assetTag", asset.getAssetTag()));
        }

        recordHistory(saved, callerSubject, "CONFIRM_TRANSFER_RECEIPT", prev, saved.getStatus().name(),
                request != null && request.receiptRemarks() != null && !request.receiptRemarks().isBlank()
                        ? request.receiptRemarks()
                        : "Physical handover confirmed; previous assignment ended and destination assignment activated.");
        auditPublisher.publishChange(
                "ASSET_TRANSFER",
                saved.getId(),
                saved.getTransferReference(),
                "ASSET_TRANSFER_COMPLETED",
                null,
                com.asseterp.common.audit.AuditResult.SUCCESS,
                request != null ? request.receiptRemarks() : null,
                Map.of(
                        "status", prev,
                        "custodianSubjectId", saved.getFromCustodianSubjectId() != null ? saved.getFromCustodianSubjectId() : "",
                        "departmentCode", saved.getFromDepartment().getCode(),
                        "location", saved.getPreviousLocationSnapshot() != null ? saved.getPreviousLocationSnapshot() : ""),
                Map.of(
                        "status", saved.getStatus().name(),
                        "custodianSubjectId", callerSubject,
                        "departmentCode", saved.getToDepartment().getCode(),
                        "location", confirmedLocationName != null ? confirmedLocationName : (saved.getPreviousLocationSnapshot() != null ? saved.getPreviousLocationSnapshot() : ""),
                        "condition", normalizedCondition != null ? normalizedCondition : asset.getCurrentCondition().name()),
                Map.of(
                        "assetId", asset.getId(),
                        "assetTag", asset.getAssetTag(),
                        "transferReference", saved.getTransferReference(),
                        "custodianSubjectId", callerSubject,
                        "complianceSyncStatus", saved.getComplianceSyncStatus() != null ? saved.getComplianceSyncStatus() : "SKIPPED"));

        return AssetTransferResponse.from(saved);
    }

    @Transactional
    public AssetTransferResponse cancel(Long transferId, String reason, Authentication authentication) {
        if (reason == null || reason.isBlank()) {
            throw new BusinessRuleException(
                    "CANCELLATION_REASON_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "A reason is required when cancelling a transfer.");
        }
        String caller = SecuritySubjectUtils.requireSubject(authentication);
        AssetTransferRequest transfer = requireTransfer(transferId);
        if (transfer.getStatus() == TransferStatus.RECEIVED
                || transfer.getStatus() == TransferStatus.REJECTED
                || transfer.getStatus() == TransferStatus.CANCELLED) {
            throw new ResourceConflictException(
                    "TRANSFER_NOT_CANCELLABLE",
                    "Transfer in status " + transfer.getStatus() + " cannot be cancelled.");
        }

        boolean isOfficer = SecuritySubjectUtils.hasRole(authentication, CommonRoles.ASSET_OFFICER)
                || SecuritySubjectUtils.hasRole(authentication, CommonRoles.SYSTEM_ADMIN);
        boolean isRequester = caller.equals(transfer.getRequestedBySubjectId());
        if (AWAITING_RECEIPT_STATUSES.contains(transfer.getStatus()) && !isOfficer) {
            throw new ForbiddenOperationException(
                    "CANCEL_REQUIRES_ASSET_OFFICER",
                    "Only an Asset Officer may cancel a transfer awaiting receipt.");
        }
        if (!isOfficer && !(isRequester && transfer.getStatus() == TransferStatus.PENDING_APPROVAL)) {
            throw new ForbiddenOperationException(
                    "CANCEL_NOT_AUTHORIZED",
                    "You are not authorized to cancel this transfer.");
        }

        // Cancel any pending destination assignment while keeping the previous assignment ACTIVE & location untouched
        if (AWAITING_RECEIPT_STATUSES.contains(transfer.getStatus())) {
            assignmentRepository
                    .findFirstByAssetIdAndStatusIn(
                            transfer.getAsset().getId(), List.of(AssignmentStatus.PENDING_CONFIRMATION))
                    .ifPresent(pending -> {
                        if (pending.getTransferRequestId() == null
                                || pending.getTransferRequestId().equals(transfer.getId())) {
                            pending.cancel("Transfer " + transfer.getTransferReference() + " cancelled: " + reason.trim());
                            assignmentRepository.saveAndFlush(pending);
                        }
                    });
        }

        String prev = transfer.getStatus().name();
        transfer.cancelWithReason(caller, reason);
        AssetTransferRequest saved = transferRepository.saveAndFlush(transfer);

        recordHistory(saved, caller, "CANCEL_TRANSFER", prev, saved.getStatus().name(), reason);
        auditPublisher.publish("ASSET_TRANSFER", saved.getId(), "CANCEL_TRANSFER",
                Map.of("assetId", saved.getAsset().getId(), "reason", reason.trim()));

        return AssetTransferResponse.from(saved);
    }

    @Transactional
    public AssetTransferResponse reportProblem(Long transferId, String reason, Authentication authentication) {
        if (reason == null || reason.isBlank()) {
            throw new BusinessRuleException(
                    "PROBLEM_REASON_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "Describe the handover problem.");
        }
        String caller = SecuritySubjectUtils.requireSubject(authentication);
        AssetTransferRequest transfer = requireTransfer(transferId);
        if (!AWAITING_RECEIPT_STATUSES.contains(transfer.getStatus())) {
            throw new ResourceConflictException(
                    "TRANSFER_NOT_AWAITING_RECEIPT",
                    "Problems can only be reported while a transfer is awaiting receipt.");
        }
        boolean isOfficer = SecuritySubjectUtils.hasRole(authentication, CommonRoles.ASSET_OFFICER)
                || SecuritySubjectUtils.hasRole(authentication, CommonRoles.SYSTEM_ADMIN);
        if (!caller.equals(transfer.getToCustodianSubjectId()) && !isOfficer) {
            throw new ForbiddenOperationException(
                    "PROBLEM_REPORT_NOT_AUTHORIZED",
                    "Only the destination custodian or Asset Officer may report a handover problem.");
        }

        transfer.reportHandoverProblem(caller, reason);
        AssetTransferRequest saved = transferRepository.saveAndFlush(transfer);

        recordHistory(saved, caller, "REPORT_HANDOVER_PROBLEM",
                saved.getStatus().name(), saved.getStatus().name(), reason);
        auditPublisher.publish("ASSET_TRANSFER", saved.getId(), "REPORT_HANDOVER_PROBLEM",
                Map.of("assetId", saved.getAsset().getId(), "reason", reason.trim()));

        return AssetTransferResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<AssetTransferHistoryResponse> getHistory(Long id, Authentication authentication) {
        AssetTransferRequest transfer = requireTransfer(id);
        assertCanView(transfer, authentication);
        if (historyRepository == null) {
            return List.of();
        }
        return historyRepository.findByTransferRequestIdOrderByOccurredAtDescIdDesc(id)
                .stream()
                .map(AssetTransferHistoryResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<AssetTransferResponse> search(
            Long assetId,
            TransferStatus status,
            Pageable pageable,
            Authentication authentication) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String requestedBy = AssetService.isCustodianOnly(authentication)
                ? SecuritySubjectUtils.requireSubject(authentication)
                : null;
        return PageResponse.from(transferRepository.search(assetId, status, requestedBy, validated)
                .map(AssetTransferResponse::from));
    }

    @Transactional(readOnly = true)
    public AssetTransferResponse getById(Long id, Authentication authentication) {
        AssetTransferRequest transfer = requireTransfer(id);
        assertCanView(transfer, authentication);
        return AssetTransferResponse.from(transfer);
    }

    private void assertCanView(AssetTransferRequest transfer, Authentication authentication) {
        if (AssetService.isCustodianOnly(authentication)) {
            String caller = SecuritySubjectUtils.requireSubject(authentication);
            boolean involved = caller.equals(transfer.getRequestedBySubjectId())
                    || caller.equals(transfer.getFromCustodianSubjectId())
                    || caller.equals(transfer.getToCustodianSubjectId());
            if (!involved) {
                throw new ForbiddenOperationException("You do not have permission to view this transfer request.");
            }
        }
    }

    private void ensureAssetTransferable(Asset asset) {
        if (asset.getStatus() == AssetStatus.DISPOSED
                || asset.getStatus() == AssetStatus.PENDING_DISPOSAL
                || asset.getStatus() == AssetStatus.UNDER_MAINTENANCE
                || asset.getStatus() == AssetStatus.UNAVAILABLE) {
            throw new ResourceConflictException(
                    "ASSET_NOT_TRANSFERABLE",
                    "Asset with status " + asset.getStatus() + " cannot be transferred.");
        }
    }

    private String resolveCurrentLocationName(Asset asset) {
        if (asset.getLocationEntity() != null) {
            return asset.getLocationEntity().getName();
        }
        return asset.getLocation();
    }

    private void recordHistory(
            AssetTransferRequest transfer,
            String actor,
            String action,
            String previousStatus,
            String newStatus,
            String remarks) {
        if (historyRepository != null && transfer.getId() != null) {
            historyRepository.save(AssetTransferHistory.record(
                    transfer, actor, action, previousStatus, newStatus, remarks));
        }
    }

    private AssetTransferRequest requireTransfer(Long id) {
        return transferRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Transfer request not found: " + id));
    }
}
