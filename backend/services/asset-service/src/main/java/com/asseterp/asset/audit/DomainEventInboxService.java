package com.asseterp.asset.audit;

import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.condition.domain.AssetConditionHistory;
import com.asseterp.asset.condition.domain.ConditionChangeSource;
import com.asseterp.asset.condition.persistence.AssetConditionHistoryRepository;
import com.asseterp.asset.software.application.SoftwareComplianceService;
import com.asseterp.asset.transfer.domain.AssetTransferRequest;
import com.asseterp.asset.transfer.persistence.AssetTransferRequestRepository;
import com.asseterp.common.audit.AuditResult;
import com.asseterp.common.error.ResourceNotFoundException;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Idempotent inbox processor for cross-service domain events received by asset-service.
 * Every event_id is inserted into processed_events inside the same local PostgreSQL transaction
 * as the business mutation so retries never duplicate updates and failures roll back atomically.
 */
@Service
public class DomainEventInboxService {

    private static final Logger log = LoggerFactory.getLogger(DomainEventInboxService.class);
    private static final List<AssignmentStatus> OPEN_ASSIGNMENT_STATUSES =
            List.of(AssignmentStatus.ACTIVE, AssignmentStatus.PENDING_CONFIRMATION);

    private final ProcessedEventRepository processedEventRepository;
    private final AssetRepository assetRepository;
    private final AssetAssignmentRepository assignmentRepository;
    private final AssetConditionHistoryRepository conditionHistoryRepository;
    private final AssetTransferRequestRepository transferRepository;
    private final AuditPublisher auditPublisher;
    private final TransactionTemplate txTemplate;
    private final TransactionTemplate readOnlyTemplate;
    private SoftwareComplianceService complianceService;

    @Autowired(required = false)
    public void setComplianceService(SoftwareComplianceService complianceService) {
        this.complianceService = complianceService;
    }

    public DomainEventInboxService(
            ProcessedEventRepository processedEventRepository,
            AssetRepository assetRepository,
            AssetAssignmentRepository assignmentRepository,
            AssetConditionHistoryRepository conditionHistoryRepository,
            AssetTransferRequestRepository transferRepository,
            AuditPublisher auditPublisher,
            PlatformTransactionManager transactionManager) {
        this.processedEventRepository = processedEventRepository;
        this.assetRepository = assetRepository;
        this.assignmentRepository = assignmentRepository;
        this.conditionHistoryRepository = conditionHistoryRepository;
        this.transferRepository = transferRepository;
        this.auditPublisher = auditPublisher;
        this.txTemplate = new TransactionTemplate(transactionManager);
        TransactionTemplate ro = new TransactionTemplate(transactionManager);
        ro.setReadOnly(true);
        this.readOnlyTemplate = ro;
    }

    public InboxResult processMaintenanceEvent(MaintenanceEventRequest request) {
        Objects.requireNonNull(request.eventId(), "eventId");
        try {
            return txTemplate.execute(status -> processMaintenanceInTx(request));
        } catch (DataIntegrityViolationException ex) {
            Boolean alreadyDone = readOnlyTemplate.execute(status ->
                    processedEventRepository.existsByEventId(request.eventId()));
            if (Boolean.TRUE.equals(alreadyDone)) {
                log.debug("Duplicate maintenance event suppressed via unique inbox constraint eventId={}", request.eventId());
                return new InboxResult(request.eventId(), true, "ALREADY_PROCESSED");
            }
            throw ex;
        }
    }

    private InboxResult processMaintenanceInTx(MaintenanceEventRequest request) {
        if (processedEventRepository.existsByEventId(request.eventId())) {
            return new InboxResult(request.eventId(), true, "ALREADY_PROCESSED");
        }
        processedEventRepository.saveAndFlush(ProcessedEvent.completed(
                request.eventId(),
                request.eventType() != null ? request.eventType() : "MAINTENANCE_ASSET_STATUS_SYNC",
                request.sourceService() != null ? request.sourceService() : "maintenance-service",
                request.correlationId()));

        Asset asset = assetRepository.findByIdForUpdate(request.assetId())
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + request.assetId()));

        AssetStatus previous = asset.getStatus();
        String requestedTarget = request.targetStatus() != null
                ? request.targetStatus().trim().toUpperCase(Locale.ROOT)
                : "ASSIGNED";
        AssetStatus resolvedTarget = previous;

        if (previous == AssetStatus.UNDER_MAINTENANCE
                && ("AVAILABLE".equals(requestedTarget) || "ASSIGNED".equals(requestedTarget))) {
            boolean hasActiveAssignment = assignmentRepository
                    .findFirstByAssetIdAndStatusIn(asset.getId(), OPEN_ASSIGNMENT_STATUSES)
                    .isPresent();
            resolvedTarget = hasActiveAssignment ? AssetStatus.ASSIGNED : AssetStatus.AVAILABLE;
            asset.transitionStatus(resolvedTarget);
        }

        String actor = request.actorSubjectId() != null && !request.actorSubjectId().isBlank()
                ? request.actorSubjectId()
                : "maintenance-service";
        if (request.newCondition() != null && !request.newCondition().isBlank()) {
            AssetCondition nextCond = AssetCondition.valueOf(request.newCondition().trim().toUpperCase(Locale.ROOT));
            if (nextCond != asset.getCurrentCondition()) {
                AssetCondition prevCond = asset.getCurrentCondition();
                asset.changeCondition(nextCond);
                conditionHistoryRepository.saveAndFlush(AssetConditionHistory.record(
                        asset,
                        prevCond,
                        nextCond,
                        request.reason() != null ? request.reason() : "Synced from maintenance event " + request.sourceReference(),
                        actor,
                        ConditionChangeSource.MAINTENANCE_HANDOFF));
            }
        }

        assetRepository.saveAndFlush(asset);

        auditPublisher.publishChange(
                "ASSET",
                asset.getId(),
                asset.getAssetTag(),
                "MAINTENANCE_STATUS_SYNC_APPLIED",
                null,
                AuditResult.SUCCESS,
                request.reason(),
                Map.of("status", previous.name()),
                Map.of("status", resolvedTarget.name()),
                Map.of(
                        "eventId", request.eventId(),
                        "sourceService", request.sourceService() != null ? request.sourceService() : "maintenance-service",
                        "sourceReference", request.sourceReference() != null ? request.sourceReference() : ""));

        return new InboxResult(request.eventId(), false,
                previous == resolvedTarget ? "NO_OP_ALREADY_SYNCED" : "STATUS_UPDATED_" + resolvedTarget.name());
    }

    public InboxResult processTransferComplianceSync(String eventId, Map<String, Object> payload) {
        Objects.requireNonNull(eventId, "eventId");
        try {
            return txTemplate.execute(status -> processComplianceInTx(eventId, payload));
        } catch (DataIntegrityViolationException ex) {
            Boolean alreadyDone = readOnlyTemplate.execute(status ->
                    processedEventRepository.existsByEventId(eventId));
            if (Boolean.TRUE.equals(alreadyDone)) {
                return new InboxResult(eventId, true, "ALREADY_PROCESSED");
            }
            throw ex;
        }
    }

    private InboxResult processComplianceInTx(String eventId, Map<String, Object> payload) {
        if (processedEventRepository.existsByEventId(eventId)) {
            return new InboxResult(eventId, true, "ALREADY_PROCESSED");
        }
        Long transferId = asLong(payload.get("transferId"));
        Long assetId = asLong(payload.get("assetId"));
        String transferRef = payload.get("transferReference") != null
                ? String.valueOf(payload.get("transferReference"))
                : "TRANSFER-" + transferId;
        String correlationId = payload.get("correlationId") != null
                ? String.valueOf(payload.get("correlationId"))
                : null;

        processedEventRepository.saveAndFlush(ProcessedEvent.completed(
                eventId,
                "ASSET_TRANSFER_COMPLIANCE_SYNC",
                "asset-service",
                correlationId));

        if (complianceService != null && assetId != null) {
            complianceService.recalculateForAsset(assetId, "Outbox compliance sync for " + transferRef);
        }
        if (transferId != null) {
            AssetTransferRequest transfer = transferRepository.findById(transferId)
                    .orElseThrow(() -> new ResourceNotFoundException("Transfer request not found: " + transferId));
            transfer.recordComplianceSync("RECALCULATED", null);
            transferRepository.saveAndFlush(transfer);
        }
        return new InboxResult(eventId, false, "COMPLIANCE_RECALCULATED");
    }

    private static Long asLong(Object val) {
        if (val instanceof Number n) return n.longValue();
        if (val instanceof String s && !s.isBlank()) return Long.parseLong(s.trim());
        return null;
    }

    public record MaintenanceEventRequest(
            String eventId,
            String eventType,
            String sourceService,
            Long assetId,
            String targetStatus,
            String newCondition,
            String reason,
            String sourceReference,
            String actorSubjectId,
            String correlationId,
            Integer schemaVersion) {
    }

    public record InboxResult(String eventId, boolean duplicate, String outcome) {
    }
}

