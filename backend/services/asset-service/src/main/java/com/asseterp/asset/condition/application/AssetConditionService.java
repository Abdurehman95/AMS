package com.asseterp.asset.condition.application;

import com.asseterp.asset.asset.application.AssetService;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.common.audit.AuditResult;
import com.asseterp.asset.condition.api.dto.AssetConditionHistoryResponse;
import com.asseterp.asset.condition.api.dto.ChangeConditionRequest;
import com.asseterp.asset.condition.api.dto.LifecycleEventResponse;
import com.asseterp.asset.condition.domain.AssetConditionHistory;
import com.asseterp.asset.condition.domain.ConditionChangeSource;
import com.asseterp.asset.condition.persistence.AssetConditionHistoryRepository;
import com.asseterp.asset.disposal.persistence.AssetDisposalRequestRepository;
import com.asseterp.asset.disposal.persistence.DisposalRecordRepository;
import com.asseterp.asset.transfer.persistence.AssetTransferRequestRepository;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AssetConditionService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "changedAt", "newCondition");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "changedAt").and(Sort.by(Sort.Direction.DESC, "id"));

    private final AssetRepository assetRepository;
    private final AssetConditionHistoryRepository conditionHistoryRepository;
    private final AssetAssignmentRepository assignmentRepository;
    private final AssetTransferRequestRepository transferRepository;
    private final AssetDisposalRequestRepository disposalRequestRepository;
    private final DisposalRecordRepository disposalRecordRepository;
    private final AuditPublisher auditPublisher;

    public AssetConditionService(
            AssetRepository assetRepository,
            AssetConditionHistoryRepository conditionHistoryRepository,
            AssetAssignmentRepository assignmentRepository,
            AssetTransferRequestRepository transferRepository,
            AssetDisposalRequestRepository disposalRequestRepository,
            DisposalRecordRepository disposalRecordRepository,
            AuditPublisher auditPublisher) {
        this.assetRepository = assetRepository;
        this.conditionHistoryRepository = conditionHistoryRepository;
        this.assignmentRepository = assignmentRepository;
        this.transferRepository = transferRepository;
        this.disposalRequestRepository = disposalRequestRepository;
        this.disposalRecordRepository = disposalRecordRepository;
        this.auditPublisher = auditPublisher;
    }

    @Transactional
    public AssetConditionHistoryResponse changeCondition(
            Long assetId,
            ChangeConditionRequest request,
            String actorSubjectId) {
        Asset asset = assetRepository.findByIdForUpdate(assetId)
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + assetId));

        if (asset.getStatus() == AssetStatus.DISPOSED) {
            throw new ResourceConflictException(
                    "ASSET_DISPOSED",
                    "Cannot change condition of a disposed asset.");
        }

        AssetCondition previous = asset.getCurrentCondition();
        asset.changeCondition(request.newCondition());
        assetRepository.saveAndFlush(asset);

        AssetConditionHistory saved = conditionHistoryRepository.saveAndFlush(AssetConditionHistory.record(
                asset,
                previous,
                request.newCondition(),
                request.remarks(),
                actorSubjectId,
                request.source() != null ? request.source() : ConditionChangeSource.MANUAL));

        auditPublisher.publishChange(
                "ASSET_CONDITION",
                asset.getId(),
                asset.getAssetTag(),
                "ASSET_CONDITION_UPDATED",
                null,
                AuditResult.SUCCESS,
                request.remarks(),
                Map.of("condition", previous != null ? previous.name() : "NONE"),
                Map.of("condition", request.newCondition().name()),
                Map.of("assetTag", asset.getAssetTag(), "source", saved.getSource().name()));

        return AssetConditionHistoryResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<AssetConditionHistoryResponse> listConditionHistory(
            Long assetId,
            Pageable pageable,
            Authentication authentication) {
        Asset asset = assetRepository.findById(assetId)
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + assetId));
        if (AssetService.isCustodianOnly(authentication)) {
            String caller = SecuritySubjectUtils.requireSubject(authentication);
            AssetAssignment current = assignmentRepository
                    .findFirstByAssetIdAndStatusIn(
                            asset.getId(), List.of(AssignmentStatus.PENDING_CONFIRMATION, AssignmentStatus.ACTIVE))
                    .orElse(null);
            if (current == null || !caller.equals(current.getCustodianSubjectId())) {
                throw new ForbiddenOperationException("You can only view condition history for assets assigned to you.");
            }
        }
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        return PageResponse.from(conditionHistoryRepository
                .findByAssetIdOrderByChangedAtDesc(assetId, validated)
                .map(AssetConditionHistoryResponse::from));
    }

    @Transactional(readOnly = true)
    public List<LifecycleEventResponse> getLifecycleHistory(Long assetId) {
        Asset asset = assetRepository.findWithDetailsById(assetId)
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + assetId));

        List<LifecycleEventResponse> events = new ArrayList<>();
        events.add(new LifecycleEventResponse(
                "ASSET_REGISTERED",
                asset.getCreatedAt(),
                asset.getCreatedBy() != null ? asset.getCreatedBy() : "SYSTEM",
                "Asset " + asset.getAssetTag() + " registered",
                Map.of("status", asset.getStatus().name(), "category", asset.getCategory().getCode())));

        conditionHistoryRepository.findByAssetIdOrderByChangedAtDesc(assetId, PageRequest.of(0, 100))
                .forEach(ch -> events.add(new LifecycleEventResponse(
                        "CONDITION_CHANGED",
                        ch.getChangedAt(),
                        ch.getChangedBySubjectId(),
                        "Condition changed from " + ch.getPreviousCondition() + " to " + ch.getNewCondition(),
                        Map.of("source", ch.getSource().name(), "remarks", ch.getRemarks()))));

        assignmentRepository.findByAssetIdOrderByAssignedAtDesc(assetId, PageRequest.of(0, 100))
                .forEach(aa -> events.add(new LifecycleEventResponse(
                        "ASSIGNMENT_" + aa.getStatus().name(),
                        aa.getAssignedAt(),
                        aa.getAssignedBy(),
                        "Assigned to department " + aa.getDepartment().getCode() + " (" + aa.getCustodianSubjectId() + ")",
                        Map.of("assignmentId", aa.getId(), "status", aa.getStatus().name()))));

        transferRepository.search(assetId, null, null, PageRequest.of(0, 100))
                .forEach(tr -> events.add(new LifecycleEventResponse(
                        "TRANSFER_" + tr.getStatus().name(),
                        tr.getRequestedAt(),
                        tr.getRequestedBySubjectId(),
                        "Transfer from " + tr.getFromDepartment().getCode() + " to " + tr.getToDepartment().getCode(),
                        Map.of("transferId", tr.getId(), "status", tr.getStatus().name()))));

        disposalRequestRepository.findByAssetIdOrderByCreatedAtDesc(assetId)
                .forEach(dr -> events.add(new LifecycleEventResponse(
                        "DISPOSAL_REQUEST_" + dr.getStatus().name(),
                        dr.getCreatedAt(),
                        dr.getRequestedBySubjectId(),
                        "Disposal request: " + dr.getReason(),
                        Map.of("disposalRequestId", dr.getId(), "status", dr.getStatus().name()))));

        disposalRecordRepository.findByAssetId(assetId).ifPresent(rec -> events.add(new LifecycleEventResponse(
                "ASSET_DISPOSED",
                rec.getCreatedAt(),
                rec.getRecordedBySubjectId(),
                "Asset disposed via " + rec.getDisposalMethod(),
                Map.of("disposalRecordId", rec.getId(), "disposalDate", rec.getDisposalDate().toString()))));

        events.sort(Comparator.comparing(LifecycleEventResponse::timestamp).reversed());
        return events;
    }
}

