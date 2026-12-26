package com.asseterp.asset.disposal.application;

import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.config.IdentifierConfig;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.disposal.api.dto.CompleteDisposalDto;
import com.asseterp.asset.disposal.api.dto.CreateDisposalRequestDto;
import com.asseterp.asset.disposal.api.dto.DisposalRecordResponse;
import com.asseterp.asset.disposal.api.dto.DisposalRequestResponse;
import com.asseterp.asset.disposal.domain.AssetDisposalRequest;
import com.asseterp.asset.disposal.domain.DisposalRecord;
import com.asseterp.asset.disposal.domain.DisposalRequestStatus;
import com.asseterp.asset.disposal.persistence.AssetDisposalRequestRepository;
import com.asseterp.asset.disposal.persistence.DisposalRecordRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AssetDisposalService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "requestedDate", "status", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id"));
    private static final List<DisposalRequestStatus> OPEN_DISPOSAL_STATUSES =
            List.of(DisposalRequestStatus.DRAFT, DisposalRequestStatus.PENDING_APPROVAL, DisposalRequestStatus.APPROVED);

    private final AssetDisposalRequestRepository disposalRequestRepository;
    private final DisposalRecordRepository disposalRecordRepository;
    private final AssetRepository assetRepository;
    private final AssetAssignmentRepository assignmentRepository;
    private final AuditPublisher auditPublisher;
    private final BusinessIdentifierGenerator identifierGenerator;

    public AssetDisposalService(
            AssetDisposalRequestRepository disposalRequestRepository,
            DisposalRecordRepository disposalRecordRepository,
            AssetRepository assetRepository,
            AssetAssignmentRepository assignmentRepository,
            AuditPublisher auditPublisher,
            BusinessIdentifierGenerator identifierGenerator) {
        this.disposalRequestRepository = disposalRequestRepository;
        this.disposalRecordRepository = disposalRecordRepository;
        this.assetRepository = assetRepository;
        this.assignmentRepository = assignmentRepository;
        this.auditPublisher = auditPublisher;
        this.identifierGenerator = identifierGenerator;
    }

    @Transactional
    public DisposalRequestResponse create(CreateDisposalRequestDto request, String actorSubjectId) {
        Asset asset = assetRepository.findByIdForUpdate(request.assetId())
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + request.assetId()));

        if (asset.getStatus() == AssetStatus.DISPOSED) {
            throw new ResourceConflictException("ASSET_ALREADY_DISPOSED", "Asset is already disposed.");
        }
        if (asset.getStatus() == AssetStatus.UNDER_MAINTENANCE) {
            throw new ResourceConflictException(
                    "ASSET_UNDER_MAINTENANCE",
                    "Cannot initiate disposal while asset is under maintenance.");
        }
        if (disposalRequestRepository.existsByAssetIdAndStatusIn(asset.getId(), OPEN_DISPOSAL_STATUSES)) {
            throw new ResourceConflictException(
                    "OPEN_DISPOSAL_EXISTS",
                    "An open disposal request already exists for this asset.");
        }

        String disposalRef = identifierGenerator.nextId(
                IdentifierConfig.PREFIX_DISPOSAL, IdentifierConfig.SEQ_DISPOSAL);
        AssetDisposalRequest saved = disposalRequestRepository.saveAndFlush(AssetDisposalRequest.create(
                disposalRef, asset, actorSubjectId, request.reason(), request.requestedDate(), request.submitForApproval()));

        if (request.submitForApproval()) {
            asset.transitionStatus(AssetStatus.PENDING_DISPOSAL);
            assetRepository.saveAndFlush(asset);
        }

        auditPublisher.publish("DISPOSAL_REQUEST", saved.getId(), "CREATE_DISPOSAL_REQUEST",
                Map.of("disposalReference", saved.getDisposalReference(),
                        "assetId", asset.getId(),
                        "status", saved.getStatus().name()));

        return DisposalRequestResponse.from(saved);
    }

    @Transactional
    public DisposalRequestResponse submit(Long requestId) {
        AssetDisposalRequest disposalRequest = requireDisposalRequest(requestId);
        if (disposalRequest.getStatus() != DisposalRequestStatus.DRAFT) {
            throw new ResourceConflictException(
                    "DISPOSAL_NOT_DRAFT",
                    "Only DRAFT disposal requests can be submitted for approval.");
        }
        Asset asset = assetRepository.findByIdForUpdate(disposalRequest.getAsset().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found"));
        if (asset.getStatus() == AssetStatus.DISPOSED) {
            throw new ResourceConflictException("ASSET_ALREADY_DISPOSED", "Asset is already disposed.");
        }
        if (asset.getStatus() == AssetStatus.UNDER_MAINTENANCE) {
            throw new ResourceConflictException(
                    "ASSET_UNDER_MAINTENANCE",
                    "Cannot submit disposal while asset is under maintenance.");
        }

        disposalRequest.submitForApproval();
        AssetDisposalRequest saved = disposalRequestRepository.saveAndFlush(disposalRequest);

        asset.transitionStatus(AssetStatus.PENDING_DISPOSAL);
        assetRepository.saveAndFlush(asset);

        auditPublisher.publish("DISPOSAL_REQUEST", saved.getId(), "SUBMIT_DISPOSAL_REQUEST",
                Map.of("assetId", asset.getId()));

        return DisposalRequestResponse.from(saved);
    }

    @Transactional
    public DisposalRequestResponse approve(Long requestId, String managerSubjectId, String notes) {
        AssetDisposalRequest disposalRequest = requireDisposalRequest(requestId);
        if (disposalRequest.getStatus() != DisposalRequestStatus.PENDING_APPROVAL) {
            throw new ResourceConflictException(
                    "DISPOSAL_NOT_PENDING_APPROVAL",
                    "Only PENDING_APPROVAL disposal requests can be approved.");
        }
        if (managerSubjectId.equals(disposalRequest.getRequestedBySubjectId())) {
            throw new ForbiddenOperationException(
                    "SELF_APPROVAL_FORBIDDEN",
                    "Requester cannot approve their own disposal request.");
        }

        disposalRequest.approve(managerSubjectId, notes);
        AssetDisposalRequest saved = disposalRequestRepository.saveAndFlush(disposalRequest);

        auditPublisher.publish("DISPOSAL_REQUEST", saved.getId(), "APPROVE_DISPOSAL_REQUEST",
                Map.of("assetId", saved.getAsset().getId()));

        return DisposalRequestResponse.from(saved);
    }

    @Transactional
    public DisposalRequestResponse reject(Long requestId, String managerSubjectId, String notes) {
        if (notes == null || notes.isBlank()) {
            throw new BusinessRuleException(
                    "REJECTION_REASON_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "Rejection notes are required.");
        }
        AssetDisposalRequest disposalRequest = requireDisposalRequest(requestId);
        if (disposalRequest.getStatus() != DisposalRequestStatus.PENDING_APPROVAL) {
            throw new ResourceConflictException(
                    "DISPOSAL_NOT_PENDING_APPROVAL",
                    "Only PENDING_APPROVAL disposal requests can be rejected.");
        }
        if (managerSubjectId.equals(disposalRequest.getRequestedBySubjectId())) {
            throw new ForbiddenOperationException(
                    "SELF_APPROVAL_FORBIDDEN",
                    "Requester cannot reject their own disposal request.");
        }

        disposalRequest.reject(managerSubjectId, notes);
        AssetDisposalRequest saved = disposalRequestRepository.saveAndFlush(disposalRequest);

        Asset asset = assetRepository.findByIdForUpdate(saved.getAsset().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found"));
        if (asset.getStatus() == AssetStatus.PENDING_DISPOSAL) {
            boolean hasActiveAssignment = assignmentRepository
                    .existsByAssetIdAndStatusIn(asset.getId(),
                            List.of(AssignmentStatus.ACTIVE, AssignmentStatus.PENDING_CONFIRMATION));
            asset.transitionStatus(hasActiveAssignment ? AssetStatus.ASSIGNED : AssetStatus.AVAILABLE);
            assetRepository.saveAndFlush(asset);
        }

        auditPublisher.publish("DISPOSAL_REQUEST", saved.getId(), "REJECT_DISPOSAL_REQUEST",
                Map.of("assetId", asset.getId(), "reason", notes.trim()));

        return DisposalRequestResponse.from(saved);
    }

    @Transactional
    public DisposalRecordResponse complete(Long requestId, CompleteDisposalDto dto, String officerSubjectId) {
        AssetDisposalRequest disposalRequest = requireDisposalRequest(requestId);
        if (disposalRequest.getStatus() != DisposalRequestStatus.APPROVED) {
            throw new ResourceConflictException(
                    "DISPOSAL_NOT_APPROVED",
                    "Only APPROVED disposal requests can be completed.");
        }

        Asset asset = assetRepository.findByIdForUpdate(disposalRequest.getAsset().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found"));
        if (asset.getStatus() == AssetStatus.DISPOSED || disposalRecordRepository.existsByAssetId(asset.getId())) {
            throw new ResourceConflictException("ASSET_ALREADY_DISPOSED", "Asset is already disposed.");
        }
        if (asset.getStatus() == AssetStatus.UNDER_MAINTENANCE) {
            throw new ResourceConflictException(
                    "ASSET_UNDER_MAINTENANCE",
                    "Cannot finalize disposal while asset is under maintenance.");
        }

        assignmentRepository.findFirstByAssetIdAndStatusIn(
                asset.getId(), List.of(AssignmentStatus.PENDING_CONFIRMATION, AssignmentStatus.ACTIVE))
                .ifPresent(assignment -> {
                    assignment.end("Asset disposed via disposal request #" + disposalRequest.getId());
                    assignmentRepository.saveAndFlush(assignment);
                });

        DisposalRecord record = disposalRecordRepository.saveAndFlush(DisposalRecord.record(
                disposalRequest,
                asset,
                dto.disposalMethod(),
                dto.disposalDate(),
                dto.disposalValue(),
                dto.remarks(),
                officerSubjectId));

        disposalRequest.markCompleted();
        disposalRequestRepository.saveAndFlush(disposalRequest);

        asset.transitionStatus(AssetStatus.DISPOSED);
        assetRepository.saveAndFlush(asset);

        auditPublisher.publish("DISPOSAL_RECORD", record.getId(), "COMPLETE_DISPOSAL",
                Map.of("assetId", asset.getId(),
                        "disposalMethod", record.getDisposalMethod(),
                        "disposalDate", record.getDisposalDate().toString()));

        return DisposalRecordResponse.from(record);
    }

    @Transactional(readOnly = true)
    public PageResponse<DisposalRequestResponse> search(Long assetId, DisposalRequestStatus status, Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        return PageResponse.from(disposalRequestRepository.search(assetId, status, validated)
                .map(DisposalRequestResponse::from));
    }

    @Transactional(readOnly = true)
    public PageResponse<DisposalRequestResponse> listPendingApprovals(Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        return PageResponse.from(disposalRequestRepository
                .findByStatusOrderBySubmittedAtAsc(DisposalRequestStatus.PENDING_APPROVAL, validated)
                .map(DisposalRequestResponse::from));
    }

    @Transactional(readOnly = true)
    public DisposalRequestResponse getById(Long requestId) {
        return DisposalRequestResponse.from(requireDisposalRequest(requestId));
    }

    @Transactional(readOnly = true)
    public List<DisposalRequestResponse> historyForAsset(Long assetId) {
        if (!assetRepository.existsById(assetId)) {
            throw new ResourceNotFoundException("Asset not found: " + assetId);
        }
        return disposalRequestRepository.findByAssetIdOrderByCreatedAtDesc(assetId)
                .stream()
                .map(DisposalRequestResponse::from)
                .toList();
    }

    private AssetDisposalRequest requireDisposalRequest(Long id) {
        return disposalRequestRepository.findWithAssetById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Disposal request not found: " + id));
    }
}

