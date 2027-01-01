package com.asseterp.asset.assetreturn.application;

import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.activity.domain.ActivityScope;
import com.asseterp.asset.asset.application.AssetDocumentService;
import com.asseterp.asset.asset.application.AssetService;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.AccessoryInspectionInput;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.CheckInAccessoryResponse;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.CheckInAttachmentResponse;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.CheckInDetailResponse;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.ChecklistItemDto;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.ConfirmCheckInRequest;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.FunctionalCheckDto;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.IssuedAccessoryItem;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.ReadinessAssessmentResponse;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.SaveAcknowledgmentRequest;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.SaveInspectionRequest;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.SaveReceiptRequest;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.SubmitReadinessRequest;
import com.asseterp.asset.assetreturn.api.dto.AssetCheckInDtos.VerifyAssetCheckInResponse;
import com.asseterp.asset.assetreturn.domain.AcknowledgmentStatus;
import com.asseterp.asset.assetreturn.domain.AssetReadinessAssessment;
import com.asseterp.asset.assetreturn.domain.AssetReturnAccessory;
import com.asseterp.asset.assetreturn.domain.AssetReturnAttachment;
import com.asseterp.asset.assetreturn.domain.AssetReturnRequest;
import com.asseterp.asset.assetreturn.domain.AssetReturnStatus;
import com.asseterp.asset.assetreturn.domain.CheckInCondition;
import com.asseterp.asset.assetreturn.domain.FunctionalCheckStatus;
import com.asseterp.asset.assetreturn.domain.MaintenanceReferralStatus;
import com.asseterp.asset.assetreturn.domain.ReadinessResult;
import com.asseterp.asset.assetreturn.persistence.AssetReadinessAssessmentRepository;
import com.asseterp.asset.assetreturn.persistence.AssetReturnAccessoryRepository;
import com.asseterp.asset.assetreturn.persistence.AssetReturnAttachmentRepository;
import com.asseterp.asset.assetreturn.persistence.AssetReturnRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.condition.domain.AssetConditionHistory;
import com.asseterp.asset.condition.domain.ConditionChangeSource;
import com.asseterp.asset.condition.persistence.AssetConditionHistoryRepository;
import com.asseterp.asset.config.IdentifierConfig;
import com.asseterp.asset.employee.domain.Employee;
import com.asseterp.asset.employee.persistence.EmployeeRepository;
import com.asseterp.asset.inventory.domain.InventoryTransaction;
import com.asseterp.asset.inventory.persistence.InventoryTransactionRepository;
import com.asseterp.asset.software.domain.LicenseAllocationStatus;
import com.asseterp.asset.software.persistence.LicenseAllocationRepository;
import com.asseterp.asset.transfer.domain.TransferStatus;
import com.asseterp.asset.transfer.persistence.AssetTransferRequestRepository;
import com.asseterp.common.audit.AuditResult;
import com.asseterp.common.audit.InternalAuditAuth;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestClient;
import org.springframework.web.multipart.MultipartFile;

@Service
public class AssetCheckInService {

    private static final Logger log = LoggerFactory.getLogger(AssetCheckInService.class);
    private static final Set<String> ALLOWED_SORT_FIELDS =
            Set.of("id", "requestedAt", "confirmedAt", "status", "createdAt");
    private static final Sort DEFAULT_SORT =
            Sort.by(Sort.Direction.DESC, "requestedAt").and(Sort.by(Sort.Direction.DESC, "id"));
    private static final List<TransferStatus> CONFLICTING_TRANSFER_STATUSES = List.of(
            TransferStatus.PENDING_APPROVAL,
            TransferStatus.APPROVED,
            TransferStatus.PROCESSED,
            TransferStatus.AWAITING_RECEIPT);
    private static final List<AssetReturnStatus> ACTIVE_RETURN_STATUSES = List.of(
            AssetReturnStatus.PENDING_CONFIRMATION,
            AssetReturnStatus.DRAFT_INSPECTION);
    private static final List<AssetReturnStatus> BLOCKING_DUPLICATE_RETURN_STATUSES = List.of(
            AssetReturnStatus.PENDING_CONFIRMATION,
            AssetReturnStatus.DRAFT_INSPECTION,
            AssetReturnStatus.CONFIRMED);

    private final AssetRepository assetRepository;
    private final AssetAssignmentRepository assignmentRepository;
    private final AssetTransferRequestRepository transferRepository;
    private final AssetReturnRepository returnRepository;
    private final AssetReturnAccessoryRepository accessoryRepository;
    private final AssetReturnAttachmentRepository attachmentRepository;
    private final AssetReadinessAssessmentRepository readinessRepository;
    private final AssetConditionHistoryRepository conditionHistoryRepository;
    private final AssetDocumentService documentService;
    private final InventoryTransactionRepository inventoryTxRepository;
    private final LicenseAllocationRepository allocationRepository;
    private final EmployeeRepository employeeRepository;
    private final BusinessIdentifierGenerator identifierGenerator;
    private final OperationalActivityService activityService;
    private final AuditPublisher auditPublisher;
    private final RestClient restClient;
    private final String maintenanceServiceUrl;
    private final String internalAuditToken;
    private TransactionTemplate txTemplate;

    @Autowired(required = false)
    public void setTransactionManager(PlatformTransactionManager transactionManager) {
        if (transactionManager != null) {
            this.txTemplate = new TransactionTemplate(transactionManager);
        }
    }

    public AssetCheckInService(
            AssetRepository assetRepository,
            AssetAssignmentRepository assignmentRepository,
            AssetTransferRequestRepository transferRepository,
            AssetReturnRepository returnRepository,
            AssetReturnAccessoryRepository accessoryRepository,
            AssetReturnAttachmentRepository attachmentRepository,
            AssetReadinessAssessmentRepository readinessRepository,
            AssetConditionHistoryRepository conditionHistoryRepository,
            AssetDocumentService documentService,
            InventoryTransactionRepository inventoryTxRepository,
            LicenseAllocationRepository allocationRepository,
            EmployeeRepository employeeRepository,
            BusinessIdentifierGenerator identifierGenerator,
            OperationalActivityService activityService,
            AuditPublisher auditPublisher,
            RestClient.Builder restClientBuilder,
            @Value("${asseterp.integration.maintenance-service-url:http://localhost:8082}") String maintenanceServiceUrl,
            @Value("${asseterp.audit.internal-token:}") String internalAuditToken) {
        this.assetRepository = assetRepository;
        this.assignmentRepository = assignmentRepository;
        this.transferRepository = transferRepository;
        this.returnRepository = returnRepository;
        this.accessoryRepository = accessoryRepository;
        this.attachmentRepository = attachmentRepository;
        this.readinessRepository = readinessRepository;
        this.conditionHistoryRepository = conditionHistoryRepository;
        this.documentService = documentService;
        this.inventoryTxRepository = inventoryTxRepository;
        this.allocationRepository = allocationRepository;
        this.employeeRepository = employeeRepository;
        this.identifierGenerator = identifierGenerator;
        this.activityService = activityService;
        this.auditPublisher = auditPublisher;
        this.restClient = restClientBuilder.build();
        this.maintenanceServiceUrl = maintenanceServiceUrl;
        this.internalAuditToken = internalAuditToken;
    }

    private static final String ASSET_TAG_PATTERN = "^[A-Za-z0-9._-]{2,80}$";

    private Asset findAssetEligibleForCheckIn(String rawTag) {
        String tag = rawTag != null ? rawTag.trim() : "";
        if (tag.isEmpty()) {
            throw new BusinessRuleException("ASSET_TAG_REQUIRED", HttpStatus.BAD_REQUEST,
                    "Asset tag is required for verification.");
        }
        if (!tag.matches(ASSET_TAG_PATTERN)) {
            throw new BusinessRuleException("INVALID_ASSET_TAG_FORMAT", HttpStatus.BAD_REQUEST,
                    "Asset tag must be 2–80 alphanumeric characters (dashes, dots, or underscores allowed).");
        }
        Asset asset = assetRepository.findByAssetTagIgnoreCase(tag)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No asset found with tag '" + tag + "'. Please verify the asset tag and try again."));
        if (asset.getStatus() == AssetStatus.DISPOSED) {
            throw new ResourceConflictException(
                    "ASSET_DISPOSED",
                    "Asset " + asset.getAssetTag() + " has been disposed and cannot be checked in.");
        }
        if (asset.getStatus() == AssetStatus.UNDER_MAINTENANCE) {
            throw new ResourceConflictException(
                    "ASSET_UNDER_MAINTENANCE",
                    "Asset " + asset.getAssetTag() + " is currently under workshop maintenance.");
        }
        return asset;
    }

    @Transactional
    public VerifyAssetCheckInResponse verifyByAssetTag(String rawTag, Authentication auth) {
        Asset asset = findAssetEligibleForCheckIn(rawTag);

        AssetAssignment assignment = assignmentRepository
                .findFirstByAssetIdAndStatusIn(asset.getId(), List.of(AssignmentStatus.ACTIVE))
                .orElseThrow(() -> new ResourceConflictException(
                        "NO_ACTIVE_ASSIGNMENT",
                        "Asset " + asset.getAssetTag() + " has no active assignment to check in."));

        if (transferRepository.existsByAssetIdAndStatusIn(asset.getId(), CONFLICTING_TRANSFER_STATUSES)) {
            throw new ResourceConflictException(
                    "CONFLICTING_TRANSFER_PENDING",
                    "Asset " + asset.getAssetTag()
                            + " has a pending transfer in progress. Complete or cancel the transfer before checking in.");
        }

        if (returnRepository.existsByAssignmentIdAndStatus(assignment.getId(), AssetReturnStatus.CONFIRMED)) {
            throw new ResourceConflictException(
                    "ALREADY_CHECKED_IN",
                    "This active assignment for " + asset.getAssetTag() + " has already been checked in.");
        }

        if (returnRepository.existsByAssignmentIdAndStatus(assignment.getId(), AssetReturnStatus.PENDING_CONFIRMATION)) {
            throw new ResourceConflictException(
                    "CONFLICTING_RETURN_PENDING",
                    "A custodian-submitted return request is already pending for " + asset.getAssetTag()
                            + ". Process or cancel it in the returns queue first.");
        }

        Optional<AssetReturnRequest> existingDraft = returnRepository
                .findFirstByAssignmentIdAndStatusIn(assignment.getId(), List.of(AssetReturnStatus.DRAFT_INSPECTION));

        Employee emp = employeeRepository.findWithDepartmentByKeycloakUserId(assignment.getCustodianSubjectId())
                .orElse(null);

        List<IssuedAccessoryItem> issuedAccessories = loadIssuedAccessories(assignment.getCustodianSubjectId());
        int deviceLicenseCount = Math.toIntExact(
                allocationRepository.countByAssetIdAndStatus(asset.getId(), LicenseAllocationStatus.ACTIVE));

        String actor = SecuritySubjectUtils.requireSubject(auth);
        activityService.record("CHECKIN_ASSET_VERIFIED", ActivityScope.ASSET, "ASSET",
                asset.getId(), asset.getAssetTag(), assignment.getCustodianSubjectId(),
                "Verified asset " + asset.getAssetTag() + " for check-in by " + actor);

        return new VerifyAssetCheckInResponse(
                asset.getId(),
                asset.getAssetTag(),
                asset.getName(),
                resolveHardwareModel(asset),
                asset.getSerialNumber(),
                asset.getCategory() != null ? asset.getCategory().getId() : null,
                asset.getCategory() != null ? asset.getCategory().getName() : null,
                asset.getStatus(),
                asset.getCurrentCondition(),
                asset.getManufacturer(),
                asset.getDescription(),
                asset.getProcessor(),
                asset.getRamSpec(),
                asset.getStorageSpec(),
                asset.getOperatingSystem(),
                asset.getOtherSpecs(),
                asset.getLocation(),
                asset.getAcquisitionDate(),
                resolveAcquisitionType(asset),
                asset.getWarrantyStartDate(),
                asset.getWarrantyExpiryDate(),
                assignment.getId(),
                assignment.getAssignedAt(),
                assignment.getDepartment() != null ? assignment.getDepartment().getId() : null,
                assignment.getDepartment() != null ? assignment.getDepartment().getCode() : null,
                assignment.getDepartment() != null ? assignment.getDepartment().getName() : null,
                assignment.getCustodianSubjectId(),
                emp != null ? emp.getId() : null,
                emp != null ? emp.getEmployeeCode() : null,
                emp != null ? emp.getFullName() : assignment.getCustodianSubjectId(),
                deviceLicenseCount,
                issuedAccessories,
                existingDraft.map(AssetReturnRequest::getId).orElse(null),
                existingDraft.map(AssetReturnRequest::getReturnReference).orElse(null));
    }

    @Transactional
    public CheckInDetailResponse saveReceipt(SaveReceiptRequest request, Authentication auth) {
        if (!Boolean.TRUE.equals(request.physicalReceiptConfirmed())) {
            throw new BusinessRuleException("PHYSICAL_RECEIPT_REQUIRED", HttpStatus.BAD_REQUEST,
                    "Confirm that the asset has been physically presented before proceeding.");
        }
        if (!Boolean.TRUE.equals(request.tagMatchesDatabase())) {
            throw new BusinessRuleException("TAG_MATCH_CONFIRMATION_REQUIRED", HttpStatus.BAD_REQUEST,
                    "Confirm that the physical asset tag matches the database record.");
        }
        boolean thirdParty = Boolean.TRUE.equals(request.thirdPartyReturn());
        boolean serialModelVerified = Boolean.TRUE.equals(request.serialModelVerified());
        if ((thirdParty || !serialModelVerified)
                && (request.discrepancyNotes() == null || request.discrepancyNotes().isBlank())) {
            throw new BusinessRuleException("DISCREPANCY_NOTES_REQUIRED", HttpStatus.BAD_REQUEST,
                    "Document discrepancy notes when returning via a third party or when serial/model does not match.");
        }

        Asset asset = findAssetEligibleForCheckIn(request.assetTag());

        AssetAssignment assignment = assignmentRepository
                .findFirstByAssetIdAndStatusIn(asset.getId(), List.of(AssignmentStatus.ACTIVE))
                .orElseThrow(() -> new ResourceConflictException(
                        "NO_ACTIVE_ASSIGNMENT",
                        "Asset " + asset.getAssetTag() + " has no active assignment."));

        if (transferRepository.existsByAssetIdAndStatusIn(asset.getId(), CONFLICTING_TRANSFER_STATUSES)) {
            throw new ResourceConflictException(
                    "CONFLICTING_TRANSFER_PENDING",
                    "Asset " + asset.getAssetTag() + " has a pending transfer in progress.");
        }
        if (returnRepository.existsByAssignmentIdAndStatus(assignment.getId(), AssetReturnStatus.CONFIRMED)) {
            throw new ResourceConflictException(
                    "ALREADY_CHECKED_IN",
                    "Asset " + asset.getAssetTag() + " assignment has already been checked in.");
        }
        if (returnRepository.existsByAssignmentIdAndStatus(assignment.getId(), AssetReturnStatus.PENDING_CONFIRMATION)) {
            throw new ResourceConflictException(
                    "CONFLICTING_RETURN_PENDING",
                    "A custodian return request is already pending for this assignment.");
        }

        String actor = SecuritySubjectUtils.requireSubject(auth);
        Employee emp = employeeRepository.findWithDepartmentByKeycloakUserId(assignment.getCustodianSubjectId())
                .orElse(null);

        Optional<AssetReturnRequest> existingDraft = returnRepository
                .findFirstByAssignmentIdAndStatusIn(assignment.getId(), List.of(AssetReturnStatus.DRAFT_INSPECTION));

        AssetReturnRequest record;
        try {
            if (existingDraft.isPresent()) {
                record = existingDraft.get();
                record.applyReceipt(
                        actor,
                        request.returnReasonCode(),
                        request.returnReason(),
                        true,
                        serialModelVerified,
                        request.actualPresenterName(),
                        request.actualPresenterSubjectId(),
                        thirdParty,
                        request.discrepancyNotes());
                record = returnRepository.saveAndFlush(record);
            } else {
                String ref = identifierGenerator.nextId(
                        IdentifierConfig.PREFIX_ASSET_RETURN, IdentifierConfig.SEQ_ASSET_RETURN);
                record = returnRepository.saveAndFlush(AssetReturnRequest.startCheckInReceipt(
                        ref,
                        assignment,
                        emp != null ? emp.getId() : null,
                        actor,
                        request.returnReasonCode(),
                        request.returnReason(),
                        true,
                        serialModelVerified,
                        request.actualPresenterName(),
                        request.actualPresenterSubjectId(),
                        thirdParty,
                        request.discrepancyNotes()));
            }
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "CHECKIN_ALREADY_IN_PROGRESS",
                    "A check-in transaction already exists for this assignment.");
        }

        activityService.record("CHECKIN_PHYSICAL_RECEIPT_CONFIRMED", ActivityScope.ASSET, "ASSET_RETURN",
                record.getId(), record.getReturnReference(), assignment.getCustodianSubjectId(),
                "Physical receipt confirmed for " + asset.getAssetTag()
                        + " presented by " + request.actualPresenterName().trim());
        auditPublisher.publishChange("ASSET_RETURN", record.getId(), record.getReturnReference(),
                "CHECKIN_PHYSICAL_RECEIPT_CONFIRMED", emp != null ? emp.getEmployeeCode() : null,
                AuditResult.SUCCESS, request.discrepancyNotes(),
                Map.of("physicalReceiptConfirmed", false),
                Map.of("physicalReceiptConfirmed", true,
                        "thirdPartyReturn", thirdParty,
                        "serialModelVerified", serialModelVerified,
                        "returnReasonCode", request.returnReasonCode().name()),
                Map.of("assetTag", asset.getAssetTag(),
                        "actualPresenter", request.actualPresenterName().trim()));

        return toDetailResponse(record.getId());
    }

    @Transactional
    public CheckInDetailResponse saveInspection(SaveInspectionRequest request, Authentication auth) {
        Asset asset = findAssetEligibleForCheckIn(request.assetTag());

        AssetAssignment assignment = assignmentRepository
                .findFirstByAssetIdAndStatusIn(asset.getId(), List.of(AssignmentStatus.ACTIVE))
                .orElseThrow(() -> new ResourceConflictException(
                        "NO_ACTIVE_ASSIGNMENT",
                        "Asset " + asset.getAssetTag() + " has no active assignment."));

        if (transferRepository.existsByAssetIdAndStatusIn(asset.getId(), CONFLICTING_TRANSFER_STATUSES)) {
            throw new ResourceConflictException(
                    "CONFLICTING_TRANSFER_PENDING",
                    "Asset " + asset.getAssetTag() + " has a pending transfer in progress.");
        }

        if (returnRepository.existsByAssignmentIdAndStatus(assignment.getId(), AssetReturnStatus.CONFIRMED)) {
            throw new ResourceConflictException(
                    "ALREADY_CHECKED_IN",
                    "Asset " + asset.getAssetTag() + " assignment has already been checked in.");
        }

        if (returnRepository.existsByAssignmentIdAndStatus(assignment.getId(), AssetReturnStatus.PENDING_CONFIRMATION)) {
            throw new ResourceConflictException(
                    "CONFLICTING_RETURN_PENDING",
                    "A custodian return request is already pending for this assignment.");
        }

        String actor = SecuritySubjectUtils.requireSubject(auth);
        Employee emp = employeeRepository.findWithDepartmentByKeycloakUserId(assignment.getCustodianSubjectId())
                .orElse(null);

        Optional<AssetReturnRequest> existingDraft = returnRepository
                .findFirstByAssignmentIdAndStatusIn(assignment.getId(), List.of(AssetReturnStatus.DRAFT_INSPECTION));

        AssetReturnRequest record;
        try {
            if (existingDraft.isPresent()) {
                record = existingDraft.get();
                record.updateInspection(actor, request.returnReason(),
                        request.inspectionCondition(), request.inspectionComments());
                record.applyInspectionDetails(
                        request.returnReasonCode(),
                        toChecklistMaps(request.physicalChecklist()),
                        toFunctionalCheckMaps(request.functionalChecks()));
                record = returnRepository.saveAndFlush(record);
                accessoryRepository.deleteByAssetReturnId(record.getId());
            } else {
                String ref = identifierGenerator.nextId(
                        IdentifierConfig.PREFIX_ASSET_RETURN, IdentifierConfig.SEQ_ASSET_RETURN);
                AssetReturnRequest draft = AssetReturnRequest.startCheckInInspection(
                        ref,
                        assignment,
                        emp != null ? emp.getId() : null,
                        actor,
                        request.returnReason(),
                        request.inspectionCondition(),
                        request.inspectionComments());
                draft.applyInspectionDetails(
                        request.returnReasonCode(),
                        toChecklistMaps(request.physicalChecklist()),
                        toFunctionalCheckMaps(request.functionalChecks()));
                record = returnRepository.saveAndFlush(draft);
            }
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "CHECKIN_ALREADY_IN_PROGRESS",
                    "A check-in inspection already exists for this assignment.");
        }

        if (request.accessories() != null && !request.accessories().isEmpty()) {
            List<AssetReturnAccessory> rows = new ArrayList<>();
            for (AccessoryInspectionInput input : request.accessories()) {
                rows.add(AssetReturnAccessory.create(
                        record,
                        input.inventoryItemId(),
                        input.accessorySku(),
                        input.accessoryName(),
                        input.expectedQuantity(),
                        input.returnedQuantity(),
                        input.returnCondition(),
                        input.comments()));
            }
            accessoryRepository.saveAllAndFlush(rows);
        }

        activityService.record("CHECKIN_INSPECTION_RECORDED", ActivityScope.ASSET, "ASSET_RETURN",
                record.getId(), record.getReturnReference(), assignment.getCustodianSubjectId(),
                "Inspection recorded for " + asset.getAssetTag() + " (" + request.inspectionCondition() + ")");
        auditPublisher.publishChange("ASSET_RETURN", record.getId(), record.getReturnReference(),
                "CHECKIN_INSPECTION_RECORDED", emp != null ? emp.getEmployeeCode() : null,
                AuditResult.SUCCESS, request.inspectionComments(),
                Map.of(),
                Map.of("inspectionCondition", request.inspectionCondition().name(),
                        "status", record.getStatus().name()),
                Map.of("assetTag", asset.getAssetTag(), "assignmentId", assignment.getId()));

        return toDetailResponse(record.getId());
    }

    @Transactional
    public CheckInAttachmentResponse uploadAttachment(Long returnId, MultipartFile file, Authentication auth) {
        AssetReturnRequest record = requireReturnWithDetails(returnId);
        if (record.getStatus() == AssetReturnStatus.CANCELLED) {
            throw new ResourceConflictException("RETURN_CANCELLED", "Cannot attach files to a cancelled check-in.");
        }
        String actor = SecuritySubjectUtils.requireSubject(auth);
        var uploaded = documentService.upload(record.getAsset().getId(), "CHECKIN_PHOTO", file, actor);
        AssetReturnAttachment link = attachmentRepository.saveAndFlush(AssetReturnAttachment.link(
                record, uploaded.id(), uploaded.fileName(), uploaded.contentType(), actor));
        activityService.record("CHECKIN_PHOTO_ATTACHED", ActivityScope.ASSET, "ASSET_RETURN",
                record.getId(), record.getReturnReference(), record.getEmployeeSubjectId(),
                "Attached photo " + uploaded.fileName() + " to check-in " + record.getReturnReference());
        return new CheckInAttachmentResponse(
                link.getId(), link.getAssetDocumentId(), link.getFileName(),
                link.getContentType(), link.getUploadedBySubjectId(), link.getUploadedAt());
    }

    @Transactional
    public CheckInDetailResponse saveAcknowledgment(
            Long returnId, SaveAcknowledgmentRequest request, Authentication auth) {
        AssetReturnRequest record = requireReturnForUpdate(returnId);
        if (record.getStatus() != AssetReturnStatus.DRAFT_INSPECTION) {
            throw new ResourceConflictException("INVALID_CHECKIN_STATE",
                    "Employee acknowledgment can only be recorded while the check-in is in DRAFT_INSPECTION status.");
        }

        String actor = SecuritySubjectUtils.requireSubject(auth);
        boolean isOfficer = SecuritySubjectUtils.extractRoleNames(auth).contains("ASSET_OFFICER")
                || auth.getAuthorities().stream().anyMatch(a -> "PERM_ASSET_RETURN_CONFIRM".equals(a.getAuthority()));
        boolean isAssignedEmployee = actor.equals(record.getEmployeeSubjectId());

        if (!isOfficer && !isAssignedEmployee) {
            throw new ForbiddenOperationException(
                    "ACKNOWLEDGMENT_FORBIDDEN",
                    "Only the assigned employee or an authorized Asset Officer may record check-in acknowledgment.");
        }

        AcknowledgmentStatus target = request.status();
        if (target == AcknowledgmentStatus.PENDING) {
            throw new BusinessRuleException("INVALID_ACK_STATUS", HttpStatus.BAD_REQUEST,
                    "Choose AGREED, DISPUTED, or UNAVAILABLE.");
        }
        if (target == AcknowledgmentStatus.UNAVAILABLE) {
            if (!isOfficer) {
                throw new ForbiddenOperationException(
                        "OFFICER_REQUIRED_FOR_UNAVAILABLE",
                        "Only an authorized Asset Officer may mark employee acknowledgment as UNAVAILABLE.");
            }
            if (request.unavailableReason() == null || request.unavailableReason().isBlank()) {
                throw new BusinessRuleException("UNAVAILABLE_REASON_REQUIRED", HttpStatus.BAD_REQUEST,
                        "A reason is required when the employee is unavailable to acknowledge.");
            }
        }
        if (target == AcknowledgmentStatus.DISPUTED
                && (request.comments() == null || request.comments().isBlank())) {
            throw new BusinessRuleException("DISAGREEMENT_COMMENTS_REQUIRED", HttpStatus.BAD_REQUEST,
                    "Comments explaining the disagreement are required when status is DISPUTED.");
        }

        record.recordAcknowledgment(
                target, actor, request.comments(), request.unavailableReason(), request.witnessInformation());
        returnRepository.saveAndFlush(record);

        String action = "CHECKIN_ACKNOWLEDGED_" + target.name();
        Employee emp = findEmployee(record.getEmployeeSubjectId());
        activityService.record(action, ActivityScope.ASSET, "ASSET_RETURN",
                record.getId(), record.getReturnReference(), record.getEmployeeSubjectId(),
                "Check-in " + record.getReturnReference() + " acknowledgment recorded as " + target);
        auditPublisher.publishChange("ASSET_RETURN", record.getId(), record.getReturnReference(),
                action, emp != null ? emp.getEmployeeCode() : null,
                target == AcknowledgmentStatus.DISPUTED ? AuditResult.REJECTED : AuditResult.SUCCESS,
                target == AcknowledgmentStatus.UNAVAILABLE ? request.unavailableReason() : request.comments(),
                Map.of("acknowledgmentStatus", "PENDING"),
                Map.of("acknowledgmentStatus", target.name()),
                Map.of("assetTag", record.getAsset().getAssetTag(),
                        "witness", request.witnessInformation() != null ? request.witnessInformation() : ""));

        return toDetailResponse(record.getId());
    }

    public CheckInDetailResponse confirmCheckIn(
            Long returnId, ConfirmCheckInRequest request, Authentication auth) {
        String actor = SecuritySubjectUtils.requireSubject(auth);

        // Execute official confirmation atomically inside ONE database transaction.
        ConfirmOutcome outcome = executeConfirmTransaction(returnId, request, actor);

        // If DAMAGED or FAULTY, immediately attempt idempotent referral to existing Workshop Management.
        // If referral fails, return record remains CONFIRMED and asset stays UNAVAILABLE (retryable safely).
        if (outcome.requiresMaintenance()) {
            tryReferToMaintenance(outcome.returnId(), actor);
        }

        return toDetailResponse(outcome.returnId());
    }

    private ConfirmOutcome executeConfirmTransaction(
            Long returnId, ConfirmCheckInRequest request, String actor) {
        TransactionTemplate tmpl = this.txTemplate;
        if (tmpl != null) {
            return tmpl.execute(status -> confirmInTx(returnId, request, actor));
        }
        return confirmInTx(returnId, request, actor);
    }

    @Transactional
    protected ConfirmOutcome confirmInTx(Long returnId, ConfirmCheckInRequest request, String actor) {
        AssetReturnRequest record = requireReturnForUpdate(returnId);
        if (record.getStatus() == AssetReturnStatus.CONFIRMED) {
            throw new ResourceConflictException("ALREADY_CHECKED_IN",
                    "Check-in " + record.getReturnReference() + " has already been confirmed.");
        }
        if (record.getStatus() != AssetReturnStatus.DRAFT_INSPECTION) {
            throw new ResourceConflictException("INVALID_CHECKIN_STATE",
                    "Only DRAFT_INSPECTION check-ins can be confirmed.");
        }

        Asset asset = assetRepository.findByIdForUpdate(record.getAsset().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found"));
        AssetAssignment assignment = assignmentRepository.findWithDetailsById(record.getAssignment().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Assignment not found"));

        if (assignment.getStatus() != AssignmentStatus.ACTIVE) {
            throw new ResourceConflictException("ASSIGNMENT_NOT_ACTIVE",
                    "The linked asset assignment is no longer active.");
        }
        if (transferRepository.existsByAssetIdAndStatusIn(asset.getId(), CONFLICTING_TRANSFER_STATUSES)) {
            throw new ResourceConflictException("CONFLICTING_TRANSFER_PENDING",
                    "Cannot confirm check-in while a conflicting transfer is pending for " + asset.getAssetTag() + ".");
        }

        // 1. Close active assignment (history preserved, never deleted)
        assignment.end("Returned via Asset Check-In " + record.getReturnReference()
                + ": " + record.getReturnReason());
        assignmentRepository.saveAndFlush(assignment);

        // 2. Always transition asset initially to UNAVAILABLE until readiness check or maintenance completes
        AssetStatus previousStatus = asset.getStatus();
        asset.transitionStatus(AssetStatus.UNAVAILABLE);

        // 3. Record condition change history
        CheckInCondition checkCond = record.getInspectionCondition() != null
                ? record.getInspectionCondition() : CheckInCondition.GOOD;
        AssetCondition mappedCondition = checkCond.toAssetCondition();
        if (mappedCondition != asset.getCurrentCondition()) {
            AssetCondition prevCond = asset.getCurrentCondition();
            asset.changeCondition(mappedCondition);
            conditionHistoryRepository.saveAndFlush(AssetConditionHistory.record(
                    asset, prevCond, mappedCondition,
                    "Inspected during Asset Check-In " + record.getReturnReference() + " (" + checkCond + ")",
                    actor, ConditionChangeSource.MANUAL));
        }
        assetRepository.saveAndFlush(asset);

        // 4. Confirm return record
        String ref = record.getReturnReference() != null
                ? record.getReturnReference()
                : identifierGenerator.nextId(IdentifierConfig.PREFIX_ASSET_RETURN, IdentifierConfig.SEQ_ASSET_RETURN);
        record.confirmCheckIn(actor, ref, request != null ? request.confirmationNotes() : null);
        returnRepository.saveAndFlush(record);

        Employee emp = findEmployee(record.getEmployeeSubjectId());
        activityService.record("CHECKIN_CONFIRMED", ActivityScope.ASSET, "ASSET_RETURN",
                record.getId(), record.getReturnReference(), record.getEmployeeSubjectId(),
                "Confirmed Asset Check-In " + record.getReturnReference() + " for " + asset.getAssetTag()
                        + " (status: " + previousStatus + " -> UNAVAILABLE)");
        auditPublisher.publishChange("ASSET_RETURN", record.getId(), record.getReturnReference(),
                "CHECKIN_CONFIRMED", emp != null ? emp.getEmployeeCode() : null,
                AuditResult.SUCCESS, record.getConfirmationNotes(),
                Map.of("assetStatus", previousStatus.name(), "assignmentStatus", "ACTIVE"),
                Map.of("assetStatus", AssetStatus.UNAVAILABLE.name(), "assignmentStatus", "ENDED",
                        "inspectionCondition", checkCond.name(),
                        "acknowledgmentStatus", record.getAcknowledgmentStatus().name()),
                Map.of("assetTag", asset.getAssetTag(),
                        "assignmentId", assignment.getId(),
                        "confirmedBy", actor));

        return new ConfirmOutcome(record.getId(), record.requiresWorkshopMaintenance());
    }

    @Transactional
    public CheckInDetailResponse submitReadiness(
            Long returnId, SubmitReadinessRequest request, Authentication auth) {
        AssetReturnRequest record = requireReturnForUpdate(returnId);
        if (record.getStatus() != AssetReturnStatus.CONFIRMED) {
            throw new ResourceConflictException("CHECKIN_NOT_CONFIRMED",
                    "Post-return readiness assessment can only be submitted after check-in is confirmed.");
        }
        if (record.requiresWorkshopMaintenance()) {
            throw new BusinessRuleException("ASSET_REQUIRES_MAINTENANCE", HttpStatus.UNPROCESSABLE_ENTITY,
                    "Damaged, faulty, or functionally failed assets must be referred to Workshop Management and cannot be marked AVAILABLE.");
        }

        Asset asset = assetRepository.findByIdForUpdate(record.getAsset().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found"));

        List<String> outstanding = new ArrayList<>();
        if (!Boolean.TRUE.equals(request.physicalUsable())) {
            outstanding.add("Physical usability confirmation");
        }
        if (!request.backupStatus().isSatisfied()) {
            outstanding.add("Data backup check");
        }
        if (!request.dataWipeStatus().isSatisfied()) {
            outstanding.add("Data wipe check");
        }
        if (!request.licenseReleaseStatus().isSatisfied()) {
            outstanding.add("Software license release/review");
        }
        if (!Boolean.TRUE.equals(request.accessoriesReviewed())) {
            outstanding.add("Accessories & record review");
        }

        boolean passed = outstanding.isEmpty();
        String actor = SecuritySubjectUtils.requireSubject(auth);
        ReadinessResult result = passed ? ReadinessResult.PASSED : ReadinessResult.INCOMPLETE;

        AssetReadinessAssessment assessment = readinessRepository.findByAssetReturnId(record.getId())
                .map(existing -> {
                    existing.apply(actor, request.physicalUsable(), request.backupStatus(),
                            request.dataWipeStatus(), request.licenseReleaseStatus(),
                            request.accessoriesReviewed(), request.readinessComments(), result);
                    return existing;
                })
                .orElseGet(() -> AssetReadinessAssessment.create(
                        record, asset.getId(), actor, request.physicalUsable(),
                        request.backupStatus(), request.dataWipeStatus(), request.licenseReleaseStatus(),
                        request.accessoriesReviewed(), request.readinessComments(), result));
        readinessRepository.saveAndFlush(assessment);

        AssetStatus prevStatus = asset.getStatus();
        if (passed && asset.getStatus() == AssetStatus.UNAVAILABLE) {
            asset.transitionStatus(AssetStatus.AVAILABLE);
            assetRepository.saveAndFlush(asset);
            record.markReadinessStatus("READY");
        } else if (!passed) {
            record.markReadinessStatus("INCOMPLETE");
        }
        returnRepository.saveAndFlush(record);

        Employee emp = findEmployee(record.getEmployeeSubjectId());
        activityService.record("CHECKIN_READINESS_" + result.name(), ActivityScope.ASSET, "ASSET_RETURN",
                record.getId(), record.getReturnReference(), record.getEmployeeSubjectId(),
                "Readiness check for " + asset.getAssetTag() + " marked " + result
                        + " (asset status: " + asset.getStatus() + ")");
        auditPublisher.publishChange("ASSET_RETURN", record.getId(), record.getReturnReference(),
                "CHECKIN_READINESS_" + result.name(), emp != null ? emp.getEmployeeCode() : null,
                passed ? AuditResult.SUCCESS : AuditResult.FAILED, request.readinessComments(),
                Map.of("assetStatus", prevStatus.name()),
                Map.of("assetStatus", asset.getStatus().name(), "readinessResult", result.name()),
                Map.of("assetTag", asset.getAssetTag(), "outstandingCount", outstanding.size()));

        return toDetailResponse(record.getId());
    }

    public CheckInDetailResponse retryMaintenanceReferral(Long returnId, Authentication auth) {
        String actor = SecuritySubjectUtils.requireSubject(auth);
        AssetReturnRequest record = requireReturnWithDetails(returnId);
        if (record.getStatus() != AssetReturnStatus.CONFIRMED) {
            throw new ResourceConflictException("CHECKIN_NOT_CONFIRMED",
                    "Confirm the return before referring to Workshop Management.");
        }
        if (!record.requiresWorkshopMaintenance()) {
            throw new BusinessRuleException("MAINTENANCE_NOT_REQUIRED", HttpStatus.UNPROCESSABLE_ENTITY,
                    "Only DAMAGED, FAULTY, or functionally failed check-ins require Workshop Management referral.");
        }
        if (record.getMaintenanceReferralStatus() == MaintenanceReferralStatus.REFERRED
                && record.getMaintenanceRequestReference() != null) {
            return toDetailResponse(record.getId());
        }
        boolean ok = tryReferToMaintenance(returnId, actor);
        if (!ok) {
            AssetReturnRequest reloaded = requireReturnWithDetails(returnId);
            throw new BusinessRuleException("MAINTENANCE_REFERRAL_FAILED", HttpStatus.BAD_GATEWAY,
                    reloaded.getMaintenanceReferralError() != null
                            ? reloaded.getMaintenanceReferralError()
                            : "Workshop Management is currently unavailable. Please retry referral.");
        }
        return toDetailResponse(returnId);
    }

    private boolean tryReferToMaintenance(Long returnId, String actor) {
        if (internalAuditToken == null || internalAuditToken.isBlank()) {
            recordReferralFailure(returnId,
                    "Internal service integration token (INTERNAL_AUDIT_TOKEN) is not configured.");
            return false;
        }
        try {
            String eventId = "CHK-MNT-" + returnId;
            Map<String, Object> payload = txTemplate != null
                    ? txTemplate.execute(status -> buildMaintenancePayload(returnId, eventId, actor))
                    : buildMaintenancePayload(returnId, eventId, actor);

            @SuppressWarnings("unchecked")
            Map<String, Object> res = restClient.post()
                    .uri(maintenanceServiceUrl + "/internal/v1/events/asset-returns")
                    .header(InternalAuditAuth.HEADER_NAME, internalAuditToken)
                    .header(CorrelationIdHolder.HEADER_NAME,
                            CorrelationIdHolder.getCurrentCorrelationId() != null
                                    ? CorrelationIdHolder.getCurrentCorrelationId() : eventId)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(Map.class);

            Long maintId = res != null && res.get("maintenanceRequestId") instanceof Number n
                    ? n.longValue() : null;
            String maintRef = res != null && res.get("maintenanceRequestRef") != null
                    ? String.valueOf(res.get("maintenanceRequestRef")) : null;
            if (maintRef == null || maintRef.isBlank()) {
                recordReferralFailure(returnId, "Maintenance service did not return a request reference.");
                return false;
            }
            recordReferralSuccess(returnId, maintId, maintRef, actor);
            return true;
        } catch (Exception ex) {
            String msg = ex.getMessage() != null && !ex.getMessage().isBlank()
                    ? ex.getMessage() : "Unable to reach Workshop Management service.";
            if (msg.length() > 500) {
                msg = msg.substring(0, 500);
            }
            log.warn("Maintenance referral failed for assetReturnId={} error={}", returnId, msg);
            recordReferralFailure(returnId, msg);
            return false;
        }
    }

    private Map<String, Object> buildMaintenancePayload(Long returnId, String eventId, String actor) {
        AssetReturnRequest snapshot = requireReturnWithDetails(returnId);
        Asset asset = assetRepository.findWithDetailsById(snapshot.getAsset().getId())
                .orElse(snapshot.getAsset());
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("eventId", eventId);
        payload.put("assetReturnId", snapshot.getId());
        payload.put("assetReturnReference", snapshot.getReturnReference());
        payload.put("assetId", asset.getId());
        payload.put("assetTag", asset.getAssetTag());
        payload.put("assetName", asset.getName());
        payload.put("hardwareModel", resolveHardwareModel(asset));
        payload.put("departmentId", snapshot.getDepartment() != null ? snapshot.getDepartment().getId() : null);
        payload.put("departmentCode", snapshot.getDepartment() != null ? snapshot.getDepartment().getCode() : null);
        payload.put("custodianSubjectId", snapshot.getEmployeeSubjectId());
        payload.put("reportedCondition", snapshot.getInspectionCondition() != null
                ? snapshot.getInspectionCondition().name() : "FAULTY");
        payload.put("inspectionComments", snapshot.getInspectionComments());
        payload.put("discrepancyNotes", snapshot.getDiscrepancyNotes());
        payload.put("failedFunctionalChecks", extractFailedFunctionalChecks(snapshot.getFunctionalChecks()));
        payload.put("damagedChecklistItems", extractDamagedChecklistItems(snapshot.getPhysicalChecklist()));
        payload.put("evidenceFiles", attachmentRepository.findByAssetReturnIdOrderByUploadedAtDesc(returnId).stream()
                .map(AssetReturnAttachment::getFileName)
                .toList());
        payload.put("priority", "HIGH");
        payload.put("actorSubjectId", actor);
        payload.put("correlationId", CorrelationIdHolder.getCurrentCorrelationId());
        return payload;
    }

    private void recordReferralSuccess(Long returnId, Long maintId, String maintRef, String actor) {
        Runnable op = () -> {
            AssetReturnRequest record = requireReturnForUpdate(returnId);
            Asset asset = assetRepository.findByIdForUpdate(record.getAsset().getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Asset not found"));
            record.markMaintenanceReferred(maintId, maintRef);
            returnRepository.saveAndFlush(record);
            if (asset.getStatus() == AssetStatus.UNAVAILABLE) {
                asset.transitionStatus(AssetStatus.UNDER_MAINTENANCE);
                assetRepository.saveAndFlush(asset);
            }
            Employee emp = findEmployee(record.getEmployeeSubjectId());
            activityService.record("CHECKIN_MAINTENANCE_REFERRED", ActivityScope.ASSET, "ASSET_RETURN",
                    record.getId(), record.getReturnReference(), record.getEmployeeSubjectId(),
                    "Referred " + asset.getAssetTag() + " to Workshop Maintenance (" + maintRef + ")");
            auditPublisher.publishChange("ASSET_RETURN", record.getId(), record.getReturnReference(),
                    "CHECKIN_MAINTENANCE_REFERRED", emp != null ? emp.getEmployeeCode() : null,
                    AuditResult.SUCCESS, "Linked maintenance request " + maintRef,
                    Map.of("assetStatus", AssetStatus.UNAVAILABLE.name()),
                    Map.of("assetStatus", AssetStatus.UNDER_MAINTENANCE.name(),
                            "maintenanceRequestReference", maintRef),
                    Map.of("assetTag", asset.getAssetTag(), "actor", actor));
        };
        if (txTemplate != null) {
            txTemplate.executeWithoutResult(s -> op.run());
        } else {
            op.run();
        }
    }

    private void recordReferralFailure(Long returnId, String error) {
        Runnable op = () -> {
            AssetReturnRequest record = requireReturnForUpdate(returnId);
            record.markMaintenanceReferralFailed(error);
            returnRepository.saveAndFlush(record);
            Employee emp = findEmployee(record.getEmployeeSubjectId());
            activityService.record("CHECKIN_MAINTENANCE_REFERRAL_FAILED", ActivityScope.ASSET, "ASSET_RETURN",
                    record.getId(), record.getReturnReference(), record.getEmployeeSubjectId(),
                    "Maintenance referral failed for " + record.getReturnReference() + ": " + error);
            auditPublisher.publishChange("ASSET_RETURN", record.getId(), record.getReturnReference(),
                    "CHECKIN_MAINTENANCE_REFERRAL_FAILED", emp != null ? emp.getEmployeeCode() : null,
                    AuditResult.FAILED, error,
                    Map.of("assetStatus", AssetStatus.UNAVAILABLE.name()),
                    Map.of("assetStatus", AssetStatus.UNAVAILABLE.name(),
                            "maintenanceReferralStatus", MaintenanceReferralStatus.FAILED.name()),
                    Map.of("assetTag", record.getAsset().getAssetTag()));
        };
        if (txTemplate != null) {
            txTemplate.executeWithoutResult(s -> op.run());
        } else {
            op.run();
        }
    }

    @Transactional
    public CheckInDetailResponse cancelDraft(Long returnId, Authentication auth) {
        AssetReturnRequest record = requireReturnForUpdate(returnId);
        if (record.getStatus() != AssetReturnStatus.DRAFT_INSPECTION) {
            throw new ResourceConflictException("INVALID_CHECKIN_STATE",
                    "Only DRAFT_INSPECTION check-ins can be cancelled.");
        }
        String actor = SecuritySubjectUtils.requireSubject(auth);
        record.cancel(actor, "Check-in draft cancelled before confirmation");
        returnRepository.saveAndFlush(record);
        return toDetailResponse(record.getId());
    }

    @Transactional(readOnly = true)
    public CheckInDetailResponse getDetail(Long returnId, Authentication auth) {
        AssetReturnRequest record = requireReturnWithDetails(returnId);
        if (AssetService.isCustodianOnly(auth)) {
            String caller = SecuritySubjectUtils.requireSubject(auth);
            if (!caller.equals(record.getEmployeeSubjectId())
                    && !caller.equals(record.getRequestedBySubjectId())) {
                throw new ForbiddenOperationException("You may only view your own asset check-in records.");
            }
        }
        return toDetailResponse(record.getId());
    }

    @Transactional(readOnly = true)
    public PageResponse<CheckInDetailResponse> list(
            AssetReturnStatus status, Long departmentId, Long assetId, Pageable pageable, Authentication auth) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String requester = AssetService.isCustodianOnly(auth)
                ? SecuritySubjectUtils.requireSubject(auth) : null;
        var page = returnRepository.search(status, departmentId, assetId, requester, validated);
        List<AssetReturnRequest> rows = page.getContent();
        if (rows.isEmpty()) {
            return PageResponse.from(page.map(r -> toDetailResponse(r.getId())));
        }

        List<Long> returnIds = rows.stream().map(AssetReturnRequest::getId).toList();
        List<Long> assetIds = rows.stream().map(r -> r.getAsset().getId()).distinct().toList();
        List<String> subjects = rows.stream()
                .map(AssetReturnRequest::getEmployeeSubjectId)
                .filter(s -> s != null && !s.isBlank())
                .distinct()
                .toList();

        Map<Long, Asset> assetById = new LinkedHashMap<>();
        assetRepository.findAll(
                (root, cq, cb) -> root.get("id").in(assetIds),
                org.springframework.data.domain.Pageable.unpaged())
                .forEach(a -> assetById.put(a.getId(), a));

        Map<String, Employee> empBySubject = new LinkedHashMap<>();
        if (!subjects.isEmpty()) {
            for (Employee e : employeeRepository.findByKeycloakUserIdIn(subjects)) {
                if (e.getKeycloakUserId() != null) {
                    empBySubject.put(e.getKeycloakUserId(), e);
                }
            }
        }

        Map<Long, List<CheckInAccessoryResponse>> accessoriesByReturn = new LinkedHashMap<>();
        for (AssetReturnAccessory a : accessoryRepository.findByAssetReturnIdInOrderByIdAsc(returnIds)) {
            accessoriesByReturn.computeIfAbsent(a.getAssetReturn().getId(), ignored -> new ArrayList<>())
                    .add(new CheckInAccessoryResponse(
                            a.getId(), a.getInventoryItemId(), a.getAccessorySku(), a.getAccessoryName(),
                            a.getExpectedQuantity(), a.getReturnedQuantity(), a.getReturnCondition(), a.getComments()));
        }

        Map<Long, List<CheckInAttachmentResponse>> attachmentsByReturn = new LinkedHashMap<>();
        for (AssetReturnAttachment a : attachmentRepository.findByAssetReturnIdInOrderByUploadedAtDesc(returnIds)) {
            attachmentsByReturn.computeIfAbsent(a.getAssetReturn().getId(), ignored -> new ArrayList<>())
                    .add(new CheckInAttachmentResponse(
                            a.getId(), a.getAssetDocumentId(), a.getFileName(),
                            a.getContentType(), a.getUploadedBySubjectId(), a.getUploadedAt()));
        }

        Map<Long, ReadinessAssessmentResponse> readinessByReturn = new LinkedHashMap<>();
        for (AssetReadinessAssessment ra : readinessRepository.findByAssetReturnIdIn(returnIds)) {
            readinessByReturn.put(ra.getAssetReturn().getId(), toReadinessDto(ra));
        }

        Map<Long, Long> licenseCountByAsset = new LinkedHashMap<>();
        for (Object[] row : allocationRepository.countGroupedByAssetIdsAndStatus(assetIds, LicenseAllocationStatus.ACTIVE)) {
            licenseCountByAsset.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
        }

        return PageResponse.from(page.map(r -> {
            Asset asset = assetById.getOrDefault(r.getAsset().getId(), r.getAsset());
            Employee emp = r.getEmployeeSubjectId() != null ? empBySubject.get(r.getEmployeeSubjectId()) : null;
            return buildDetailResponse(
                    r,
                    asset,
                    emp,
                    licenseCountByAsset.getOrDefault(asset.getId(), 0L).intValue(),
                    accessoriesByReturn.getOrDefault(r.getId(), List.of()),
                    attachmentsByReturn.getOrDefault(r.getId(), List.of()),
                    readinessByReturn.get(r.getId()));
        }));
    }

    private CheckInDetailResponse toDetailResponse(Long id) {
        AssetReturnRequest r = requireReturnWithDetails(id);
        Asset asset = assetRepository.findWithDetailsById(r.getAsset().getId()).orElse(r.getAsset());
        Employee emp = findEmployee(r.getEmployeeSubjectId());

        List<CheckInAccessoryResponse> accessories = accessoryRepository
                .findByAssetReturnIdOrderByIdAsc(r.getId()).stream()
                .map(a -> new CheckInAccessoryResponse(
                        a.getId(), a.getInventoryItemId(), a.getAccessorySku(), a.getAccessoryName(),
                        a.getExpectedQuantity(), a.getReturnedQuantity(), a.getReturnCondition(), a.getComments()))
                .toList();
        List<CheckInAttachmentResponse> attachments = attachmentRepository
                .findByAssetReturnIdOrderByUploadedAtDesc(r.getId()).stream()
                .map(a -> new CheckInAttachmentResponse(
                        a.getId(), a.getAssetDocumentId(), a.getFileName(),
                        a.getContentType(), a.getUploadedBySubjectId(), a.getUploadedAt()))
                .toList();
        ReadinessAssessmentResponse readinessDto = readinessRepository.findByAssetReturnId(r.getId())
                .map(AssetCheckInService::toReadinessDto)
                .orElse(null);

        int deviceLicenseCount = Math.toIntExact(
                allocationRepository.countByAssetIdAndStatus(asset.getId(), LicenseAllocationStatus.ACTIVE));

        return buildDetailResponse(r, asset, emp, deviceLicenseCount, accessories, attachments, readinessDto);
    }

    private static ReadinessAssessmentResponse toReadinessDto(AssetReadinessAssessment ra) {
        List<String> outstanding = new ArrayList<>();
        if (!ra.isPhysicalUsable()) outstanding.add("Physical usability confirmation");
        if (!ra.getBackupStatus().isSatisfied()) outstanding.add("Data backup check");
        if (!ra.getDataWipeStatus().isSatisfied()) outstanding.add("Data wipe check");
        if (!ra.getLicenseReleaseStatus().isSatisfied()) outstanding.add("Software license release/review");
        if (!ra.isAccessoriesReviewed()) outstanding.add("Accessories & record review");
        return new ReadinessAssessmentResponse(
                ra.getId(), ra.getAssessedBySubjectId(), ra.isPhysicalUsable(),
                ra.getBackupStatus(), ra.getDataWipeStatus(), ra.getLicenseReleaseStatus(),
                ra.isAccessoriesReviewed(), ra.getReadinessComments(),
                ra.getReadinessResult(), outstanding, ra.getAssessedAt());
    }

    private static CheckInDetailResponse buildDetailResponse(
            AssetReturnRequest r,
            Asset asset,
            Employee emp,
            int deviceLicenseCount,
            List<CheckInAccessoryResponse> accessories,
            List<CheckInAttachmentResponse> attachments,
            ReadinessAssessmentResponse readinessDto) {
        return new CheckInDetailResponse(
                r.getId(), r.getReturnReference(), r.getStatus(), r.getChannel(),
                asset.getId(), asset.getAssetTag(), asset.getName(),
                resolveHardwareModel(asset), asset.getSerialNumber(),
                asset.getCategory() != null ? asset.getCategory().getName() : null,
                asset.getStatus(),
                asset.getCurrentCondition(),
                asset.getManufacturer(),
                asset.getDescription(),
                asset.getProcessor(),
                asset.getRamSpec(),
                asset.getStorageSpec(),
                asset.getOperatingSystem(),
                asset.getOtherSpecs(),
                asset.getLocation(),
                asset.getAcquisitionDate(),
                resolveAcquisitionType(asset),
                asset.getWarrantyStartDate(),
                asset.getWarrantyExpiryDate(),
                r.getAssignment().getId(), r.getAssignment().getAssignedAt(),
                r.getAssignment().getStatus().name(),
                r.getDepartment() != null ? r.getDepartment().getId() : null,
                r.getDepartment() != null ? r.getDepartment().getCode() : null,
                r.getDepartment() != null ? r.getDepartment().getName() : null,
                emp != null ? emp.getId() : r.getEmployeeId(),
                emp != null ? emp.getEmployeeCode() : null,
                emp != null ? emp.getFullName() : r.getEmployeeSubjectId(),
                r.getEmployeeSubjectId(),
                r.getReturnReason(), r.getInspectionCondition(), r.getInspectionComments(),
                r.getInspectedBySubjectId(), r.getInspectedAt(),
                r.getAcknowledgmentStatus(), r.getAcknowledgmentComments(),
                r.getAcknowledgedBySubjectId(), r.getAcknowledgedAt(),
                r.getUnavailableReason(), r.getWitnessInformation(),
                r.getConfirmedBySubjectId(), r.getConfirmedAt(), r.getConfirmationNotes(),
                r.getReadinessStatus(),
                r.getMaintenanceRequestId(), r.getMaintenanceRequestReference(),
                r.getMaintenanceReferralStatus(), r.getMaintenanceReferralError(),
                deviceLicenseCount, accessories, attachments, readinessDto,
                r.getReturnReasonCode(),
                r.isPhysicalReceiptConfirmed(),
                r.getPhysicalReceiptConfirmedAt(),
                r.getPhysicalReceiptConfirmedBySubjectId(),
                r.isTagMatchesDatabase(),
                r.isSerialModelVerified(),
                r.getActualPresenterName(),
                r.getActualPresenterSubjectId(),
                r.isThirdPartyReturn(),
                r.getDiscrepancyNotes(),
                fromChecklistMaps(r.getPhysicalChecklist()),
                fromFunctionalCheckMaps(r.getFunctionalChecks()));
    }

    private static String resolveAcquisitionType(Asset asset) {
        if (asset.getReceivedItem() != null
                && asset.getReceivedItem().getReceivingRecord() != null
                && asset.getReceivedItem().getReceivingRecord().getReceivingType() != null) {
            return asset.getReceivedItem().getReceivingRecord().getReceivingType().name();
        }
        return null;
    }

    private static List<Map<String, Object>> toChecklistMaps(List<ChecklistItemDto> items) {
        if (items == null || items.isEmpty()) {
            return List.of();
        }
        List<Map<String, Object>> list = new ArrayList<>();
        for (ChecklistItemDto item : items) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("itemKey", item.itemKey().trim());
            m.put("label", item.label().trim());
            m.put("status", item.status().trim().toUpperCase(java.util.Locale.ROOT));
            if (item.notes() != null && !item.notes().isBlank()) {
                m.put("notes", item.notes().trim());
            }
            list.add(m);
        }
        return list;
    }

    private static List<ChecklistItemDto> fromChecklistMaps(List<Map<String, Object>> rows) {
        if (rows == null || rows.isEmpty()) {
            return List.of();
        }
        List<ChecklistItemDto> list = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            list.add(new ChecklistItemDto(
                    String.valueOf(row.getOrDefault("itemKey", "")),
                    String.valueOf(row.getOrDefault("label", "")),
                    String.valueOf(row.getOrDefault("status", "OK")),
                    row.get("notes") != null ? String.valueOf(row.get("notes")) : null));
        }
        return list;
    }

    private static List<Map<String, Object>> toFunctionalCheckMaps(List<FunctionalCheckDto> items) {
        if (items == null || items.isEmpty()) {
            return List.of();
        }
        List<Map<String, Object>> list = new ArrayList<>();
        for (FunctionalCheckDto item : items) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("checkKey", item.checkKey().trim());
            m.put("label", item.label().trim());
            m.put("result", item.result().name());
            if (item.notes() != null && !item.notes().isBlank()) {
                m.put("notes", item.notes().trim());
            }
            list.add(m);
        }
        return list;
    }

    private static List<FunctionalCheckDto> fromFunctionalCheckMaps(List<Map<String, Object>> rows) {
        if (rows == null || rows.isEmpty()) {
            return List.of();
        }
        List<FunctionalCheckDto> list = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            FunctionalCheckStatus result = FunctionalCheckStatus.NOT_TESTED;
            Object raw = row.get("result");
            if (raw != null) {
                try {
                    result = FunctionalCheckStatus.valueOf(String.valueOf(raw).toUpperCase(java.util.Locale.ROOT));
                } catch (IllegalArgumentException ignored) {
                    result = FunctionalCheckStatus.NOT_TESTED;
                }
            }
            list.add(new FunctionalCheckDto(
                    String.valueOf(row.getOrDefault("checkKey", "")),
                    String.valueOf(row.getOrDefault("label", "")),
                    result,
                    row.get("notes") != null ? String.valueOf(row.get("notes")) : null));
        }
        return list;
    }

    private static List<String> extractFailedFunctionalChecks(List<Map<String, Object>> rows) {
        if (rows == null || rows.isEmpty()) {
            return List.of();
        }
        List<String> failed = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            if ("FAIL".equalsIgnoreCase(String.valueOf(row.get("result")))) {
                String label = String.valueOf(row.getOrDefault("label", row.getOrDefault("checkKey", "Check")));
                Object notes = row.get("notes");
                failed.add(notes != null && !String.valueOf(notes).isBlank()
                        ? label + " (" + notes + ")" : label);
            }
        }
        return failed;
    }

    private static List<String> extractDamagedChecklistItems(List<Map<String, Object>> rows) {
        if (rows == null || rows.isEmpty()) {
            return List.of();
        }
        List<String> findings = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            String st = String.valueOf(row.getOrDefault("status", ""));
            if ("DAMAGED".equalsIgnoreCase(st) || "MISSING".equalsIgnoreCase(st)) {
                String label = String.valueOf(row.getOrDefault("label", row.getOrDefault("itemKey", "Item")));
                Object notes = row.get("notes");
                findings.add(label + ": " + st
                        + (notes != null && !String.valueOf(notes).isBlank() ? " (" + notes + ")" : ""));
            }
        }
        return findings;
    }

    private List<IssuedAccessoryItem> loadIssuedAccessories(String custodianSubjectId) {
        Map<Long, Integer> net = new LinkedHashMap<>();
        Map<Long, String> skus = new LinkedHashMap<>();
        Map<Long, String> names = new LinkedHashMap<>();
        Map<Long, String> units = new LinkedHashMap<>();
        for (InventoryTransaction tx : inventoryTxRepository
                .findByCustodianSubjectIdOrderByOccurredAtDescIdDesc(custodianSubjectId)) {
            Long itemId = tx.getInventoryItem().getId();
            skus.putIfAbsent(itemId, tx.getInventoryItem().getSku());
            names.putIfAbsent(itemId, tx.getInventoryItem().getName());
            units.putIfAbsent(itemId, tx.getInventoryItem().getUnitOfMeasure());
            int delta = switch (tx.getTransactionType()) {
                case ISSUE -> Math.abs(tx.getQuantityDelta());
                case RETURN -> -Math.abs(tx.getQuantityDelta());
                default -> 0;
            };
            net.merge(itemId, delta, Integer::sum);
        }
        List<IssuedAccessoryItem> list = new ArrayList<>();
        for (var e : net.entrySet()) {
            if (e.getValue() > 0) {
                list.add(new IssuedAccessoryItem(
                        e.getKey(), skus.get(e.getKey()), names.get(e.getKey()),
                        units.get(e.getKey()), e.getValue()));
            }
        }
        return list;
    }

    private AssetReturnRequest requireReturnWithDetails(Long id) {
        return returnRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Asset check-in record not found: " + id));
    }

    private AssetReturnRequest requireReturnForUpdate(Long id) {
        returnRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Asset check-in record not found: " + id));
        return requireReturnWithDetails(id);
    }

    private Employee findEmployee(String subjectId) {
        if (subjectId == null || subjectId.isBlank()) {
            return null;
        }
        return employeeRepository.findWithDepartmentByKeycloakUserId(subjectId).orElse(null);
    }

    private static String resolveHardwareModel(Asset asset) {
        if (asset.getHardwareModel() != null && asset.getHardwareModel().getModelName() != null) {
            return asset.getHardwareModel().getModelName();
        }
        return asset.getModel() != null && !asset.getModel().isBlank() ? asset.getModel() : asset.getName();
    }

    private record ConfirmOutcome(Long returnId, boolean requiresMaintenance) {
    }
}

