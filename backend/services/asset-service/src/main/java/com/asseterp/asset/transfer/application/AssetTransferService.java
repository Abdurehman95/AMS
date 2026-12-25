package com.asseterp.asset.transfer.application;

import com.asseterp.asset.asset.application.AssetService;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.department.application.DepartmentService;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.application.CustodianEligibilityValidator;
import com.asseterp.asset.software.application.SoftwareComplianceService;
import com.asseterp.asset.transfer.api.dto.AssetTransferResponse;
import com.asseterp.asset.transfer.api.dto.SubmitTransferRequest;
import com.asseterp.asset.transfer.api.dto.TransferDecisionRequest;
import com.asseterp.asset.transfer.domain.AssetTransferRequest;
import com.asseterp.asset.transfer.domain.TransferStatus;
import com.asseterp.asset.transfer.persistence.AssetTransferRequestRepository;
import com.asseterp.asset.user.application.UserAccountSyncService;
import com.asseterp.asset.user.domain.UserAccount;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.util.List;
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
    private static final List<TransferStatus> OPEN_TRANSFER_STATUSES =
            List.of(TransferStatus.PENDING_APPROVAL, TransferStatus.APPROVED, TransferStatus.PROCESSED);

    private final AssetTransferRequestRepository transferRepository;
    private final AssetRepository assetRepository;
    private final AssetAssignmentRepository assignmentRepository;
    private final DepartmentService departmentService;
    private final UserAccountSyncService userAccountSyncService;
    private final CustodianEligibilityValidator custodianEligibilityValidator;
    private final AuditPublisher auditPublisher;
    private SoftwareComplianceService complianceService;

    @Autowired(required = false)
    public void setComplianceService(SoftwareComplianceService complianceService) {
        this.complianceService = complianceService;
    }

    public AssetTransferService(
            AssetTransferRequestRepository transferRepository,
            AssetRepository assetRepository,
            AssetAssignmentRepository assignmentRepository,
            DepartmentService departmentService,
            UserAccountSyncService userAccountSyncService,
            CustodianEligibilityValidator custodianEligibilityValidator,
            AuditPublisher auditPublisher) {
        this.transferRepository = transferRepository;
        this.assetRepository = assetRepository;
        this.assignmentRepository = assignmentRepository;
        this.departmentService = departmentService;
        this.userAccountSyncService = userAccountSyncService;
        this.custodianEligibilityValidator = custodianEligibilityValidator;
        this.auditPublisher = auditPublisher;
    }

    @Transactional
    public AssetTransferResponse submit(SubmitTransferRequest request, Authentication authentication) {
        String callerSubject = SecuritySubjectUtils.requireSubject(authentication);

        Asset asset = assetRepository.findByIdForUpdate(request.assetId())
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + request.assetId()));

        if (asset.getStatus() == AssetStatus.DISPOSED
                || asset.getStatus() == AssetStatus.PENDING_DISPOSAL
                || asset.getStatus() == AssetStatus.UNDER_MAINTENANCE
                || asset.getStatus() == AssetStatus.UNAVAILABLE) {
            throw new ResourceConflictException(
                    "ASSET_NOT_TRANSFERABLE",
                    "Asset with status " + asset.getStatus() + " cannot be transferred.");
        }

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
        custodianEligibilityValidator.requireEligibleCustodianForDepartment(toDept, cleanToCustodian);

        AssetTransferRequest saved = transferRepository.saveAndFlush(AssetTransferRequest.submit(
                asset,
                fromDept,
                toDept,
                activeAssignment.getCustodianSubjectId(),
                cleanToCustodian,
                callerSubject,
                request.reason()));

        auditPublisher.publish("ASSET_TRANSFER", saved.getId(), "SUBMIT_TRANSFER",
                Map.of("assetId", asset.getId(),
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

        if (Boolean.TRUE.equals(request.approved())) {
            transfer.approve(managerSubjectId, request.notes());
        } else {
            transfer.reject(managerSubjectId, request.notes());
        }
        AssetTransferRequest saved = transferRepository.saveAndFlush(transfer);

        auditPublisher.publish("ASSET_TRANSFER", saved.getId(),
                Boolean.TRUE.equals(request.approved()) ? "APPROVE_TRANSFER" : "REJECT_TRANSFER",
                Map.of("assetId", saved.getAsset().getId(), "status", saved.getStatus().name()));

        return AssetTransferResponse.from(saved);
    }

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
        if (asset.getStatus() == AssetStatus.DISPOSED
                || asset.getStatus() == AssetStatus.PENDING_DISPOSAL
                || asset.getStatus() == AssetStatus.UNDER_MAINTENANCE
                || asset.getStatus() == AssetStatus.UNAVAILABLE) {
            throw new ResourceConflictException(
                    "ASSET_NOT_TRANSFERABLE",
                    "Asset with status " + asset.getStatus() + " cannot complete transfer processing.");
        }

        AssetAssignment currentAssignment = assignmentRepository
                .findFirstByAssetIdAndStatusIn(
                        asset.getId(), List.of(AssignmentStatus.PENDING_CONFIRMATION, AssignmentStatus.ACTIVE))
                .orElseThrow(() -> new ResourceConflictException(
                        "NO_ACTIVE_ASSIGNMENT",
                        "Expected active assignment not found during transfer processing."));

        currentAssignment.end("Transferred via request #" + transfer.getId());
        assignmentRepository.saveAndFlush(currentAssignment);

        Department destinationDept = departmentService.requireDepartment(transfer.getToDepartment().getId());
        custodianEligibilityValidator.requireEligibleCustodianForDepartment(
                destinationDept,
                transfer.getToCustodianSubjectId());
        UserAccount toCustodianUser = userAccountSyncService
                .findBySubject(transfer.getToCustodianSubjectId()).orElse(null);

        AssetAssignment nextAssignment = AssetAssignment.createPending(
                asset,
                destinationDept,
                transfer.getToCustodianSubjectId(),
                toCustodianUser,
                officerSubjectId);
        assignmentRepository.saveAndFlush(nextAssignment);

        transfer.markProcessed();
        AssetTransferRequest saved = transferRepository.saveAndFlush(transfer);

        asset.updateLocation(destinationDept.getName());
        assetRepository.saveAndFlush(asset);

        if (complianceService != null) {
            complianceService.recalculateForAsset(
                    asset.getId(),
                    "Asset transferred via request #" + saved.getId());
        }

        auditPublisher.publish("ASSET_TRANSFER", saved.getId(), "PROCESS_TRANSFER",
                Map.of("assetId", asset.getId(),
                        "toDepartmentId", destinationDept.getId(),
                        "toCustodianSubjectId", saved.getToCustodianSubjectId()));

        return AssetTransferResponse.from(saved);
    }

    @Transactional
    public AssetTransferResponse confirmReceipt(Long transferId, Authentication authentication) {
        String callerSubject = SecuritySubjectUtils.requireSubject(authentication);
        AssetTransferRequest transfer = requireTransfer(transferId);
        if (transfer.getStatus() != TransferStatus.PROCESSED) {
            throw new ResourceConflictException(
                    "TRANSFER_NOT_PROCESSED",
                    "Only PROCESSED transfers can have receipt confirmed.");
        }
        if (!callerSubject.equals(transfer.getToCustodianSubjectId())) {
            throw new ForbiddenOperationException(
                    "TRANSFER_RECEIPT_NOT_OWNED",
                    "Only the destination custodian may confirm transfer receipt.");
        }

        AssetAssignment pendingAssignment = assignmentRepository
                .findFirstByAssetIdAndStatusIn(
                        transfer.getAsset().getId(), List.of(AssignmentStatus.PENDING_CONFIRMATION))
                .orElseThrow(() -> new ResourceConflictException(
                        "PENDING_ASSIGNMENT_NOT_FOUND",
                        "Pending assignment for processed transfer was not found."));

        pendingAssignment.confirmReceipt();
        assignmentRepository.saveAndFlush(pendingAssignment);

        transfer.markReceived();
        AssetTransferRequest saved = transferRepository.saveAndFlush(transfer);

        if (complianceService != null) {
            complianceService.recalculateForAsset(
                    transfer.getAsset().getId(),
                    "Transfer receipt confirmed by " + callerSubject);
        }

        auditPublisher.publish("ASSET_TRANSFER", saved.getId(), "CONFIRM_TRANSFER_RECEIPT",
                Map.of("assetId", saved.getAsset().getId(), "custodianSubjectId", callerSubject));

        return AssetTransferResponse.from(saved);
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
        if (AssetService.isCustodianOnly(authentication)) {
            String caller = SecuritySubjectUtils.requireSubject(authentication);
            boolean involved = caller.equals(transfer.getRequestedBySubjectId())
                    || caller.equals(transfer.getFromCustodianSubjectId())
                    || caller.equals(transfer.getToCustodianSubjectId());
            if (!involved) {
                throw new ForbiddenOperationException("You do not have permission to view this transfer request.");
            }
        }
        return AssetTransferResponse.from(transfer);
    }

    private AssetTransferRequest requireTransfer(Long id) {
        return transferRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Transfer request not found: " + id));
    }
}

