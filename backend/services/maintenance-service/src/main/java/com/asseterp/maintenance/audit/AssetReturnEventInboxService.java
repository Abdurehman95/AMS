package com.asseterp.maintenance.audit;

import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import com.asseterp.maintenance.activity.application.MaintenanceActivityService;
import com.asseterp.maintenance.config.IdentifierConfig;
import com.asseterp.maintenance.request.domain.MaintenancePriority;
import com.asseterp.maintenance.request.domain.MaintenanceRequest;
import com.asseterp.maintenance.request.persistence.MaintenanceRequestRepository;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Idempotent inbox processor for damaged/faulty Asset Check-In referrals received by maintenance-service.
 * Uses processed_events (event_id unique) + uq_maint_req_asset_return_id so retries never create duplicates.
 */
@Service
public class AssetReturnEventInboxService {

    private static final Logger log = LoggerFactory.getLogger(AssetReturnEventInboxService.class);

    private final ProcessedEventRepository processedEventRepository;
    private final MaintenanceRequestRepository requestRepository;
    private final BusinessIdentifierGenerator identifierGenerator;
    private final AuditPublisher auditPublisher;
    private final TransactionTemplate txTemplate;
    private final TransactionTemplate readOnlyTemplate;
    private MaintenanceActivityService activityService;

    @Autowired(required = false)
    public void setActivityService(MaintenanceActivityService activityService) {
        this.activityService = activityService;
    }

    public AssetReturnEventInboxService(
            ProcessedEventRepository processedEventRepository,
            MaintenanceRequestRepository requestRepository,
            BusinessIdentifierGenerator identifierGenerator,
            AuditPublisher auditPublisher,
            PlatformTransactionManager transactionManager) {
        this.processedEventRepository = processedEventRepository;
        this.requestRepository = requestRepository;
        this.identifierGenerator = identifierGenerator;
        this.auditPublisher = auditPublisher;
        this.txTemplate = new TransactionTemplate(transactionManager);
        TransactionTemplate ro = new TransactionTemplate(transactionManager);
        ro.setReadOnly(true);
        this.readOnlyTemplate = ro;
    }

    public AssetReturnInboxResult processAssetReturnEvent(AssetReturnMaintenanceRequest request) {
        Objects.requireNonNull(request.eventId(), "eventId");
        try {
            return txTemplate.execute(status -> processInTx(request));
        } catch (DataIntegrityViolationException ex) {
            AssetReturnInboxResult replayed = readOnlyTemplate.execute(status -> {
                if (request.assetReturnId() != null) {
                    Optional<MaintenanceRequest> existing =
                            requestRepository.findByAssetReturnId(request.assetReturnId());
                    if (existing.isPresent()) {
                        MaintenanceRequest mr = existing.get();
                        return new AssetReturnInboxResult(
                                request.eventId(), true, "ALREADY_LINKED",
                                mr.getId(), mr.getRequestReference(), mr.getStatus().name());
                    }
                }
                if (processedEventRepository.existsByEventId(request.eventId())) {
                    return new AssetReturnInboxResult(
                            request.eventId(), true, "ALREADY_PROCESSED", null, null, null);
                }
                return null;
            });
            if (replayed != null) {
                log.debug("Duplicate asset-return maintenance referral suppressed eventId={} returnId={}",
                        request.eventId(), request.assetReturnId());
                return replayed;
            }
            throw ex;
        }
    }

    private AssetReturnInboxResult processInTx(AssetReturnMaintenanceRequest request) {
        if (request.assetReturnId() != null) {
            Optional<MaintenanceRequest> existing =
                    requestRepository.findByAssetReturnId(request.assetReturnId());
            if (existing.isPresent()) {
                MaintenanceRequest mr = existing.get();
                if (!processedEventRepository.existsByEventId(request.eventId())) {
                    processedEventRepository.saveAndFlush(ProcessedEvent.completed(
                            request.eventId(),
                            "ASSET_CHECKIN_MAINTENANCE_REQUESTED",
                            "asset-service",
                            request.correlationId()));
                }
                return new AssetReturnInboxResult(
                        request.eventId(), true, "ALREADY_LINKED",
                        mr.getId(), mr.getRequestReference(), mr.getStatus().name());
            }
        }

        if (processedEventRepository.existsByEventId(request.eventId())) {
            return new AssetReturnInboxResult(
                    request.eventId(), true, "ALREADY_PROCESSED", null, null, null);
        }

        if (request.assetId() == null) {
            throw new IllegalArgumentException("assetId is required for asset check-in maintenance referral");
        }

        processedEventRepository.saveAndFlush(ProcessedEvent.completed(
                request.eventId(),
                "ASSET_CHECKIN_MAINTENANCE_REQUESTED",
                "asset-service",
                request.correlationId()));

        String ref = identifierGenerator.nextId(
                IdentifierConfig.PREFIX_MAINTENANCE, IdentifierConfig.SEQ_MAINTENANCE);
        String actor = request.actorSubjectId() != null && !request.actorSubjectId().isBlank()
                ? request.actorSubjectId().trim()
                : "asset-service";
        String description = buildDescription(request);
        MaintenancePriority priority = MaintenancePriority.HIGH;
        if (request.priority() != null && !request.priority().isBlank()) {
            try {
                priority = MaintenancePriority.valueOf(request.priority().trim().toUpperCase());
            } catch (IllegalArgumentException ignored) {
                priority = MaintenancePriority.HIGH;
            }
        }

        MaintenanceRequest draft = MaintenanceRequest.create(
                ref,
                request.assetId(),
                request.assetTag(),
                actor,
                description,
                priority,
                false);
        draft.setOwnershipContext(request.departmentId(), request.departmentCode(), request.custodianSubjectId());
        draft.linkAssetReturn(request.assetReturnId(), request.assetReturnReference());
        MaintenanceRequest saved = requestRepository.saveAndFlush(draft);

        if (activityService != null) {
            activityService.record(
                    UUID.randomUUID().toString(),
                    "CREATE_MAINTENANCE_REQUEST",
                    actor,
                    "MAINTENANCE_REQUEST",
                    String.valueOf(saved.getId()),
                    saved.getRequestReference(),
                    saved.getAssetId(),
                    null,
                    request.custodianSubjectId(),
                    "Created maintenance request " + saved.getRequestReference()
                            + " from asset check-in " + saved.getAssetReturnReference());
        }
        if (auditPublisher != null) {
            auditPublisher.publish(
                    "MAINTENANCE_REQUEST",
                    saved.getId(),
                    "CREATE_MAINTENANCE_FROM_CHECKIN",
                    Map.of(
                            "requestReference", saved.getRequestReference(),
                            "assetId", saved.getAssetId(),
                            "assetReturnReference", saved.getAssetReturnReference() != null
                                    ? saved.getAssetReturnReference() : "",
                            "assetReturnId", saved.getAssetReturnId() != null
                                    ? saved.getAssetReturnId() : 0L,
                            "eventId", request.eventId()));
        }

        return new AssetReturnInboxResult(
                request.eventId(), false, "MAINTENANCE_REQUEST_CREATED",
                saved.getId(), saved.getRequestReference(), saved.getStatus().name());
    }

    private static String buildDescription(AssetReturnMaintenanceRequest req) {
        StringBuilder sb = new StringBuilder();
        sb.append("Asset Check-In ");
        if (req.assetReturnReference() != null && !req.assetReturnReference().isBlank()) {
            sb.append(req.assetReturnReference()).append(" — ");
        }
        if (req.assetName() != null && !req.assetName().isBlank()) {
            sb.append(req.assetName()).append(" ");
        }
        if (req.hardwareModel() != null && !req.hardwareModel().isBlank()) {
            sb.append("(").append(req.hardwareModel()).append(") ");
        }
        sb.append("returned in ").append(req.reportedCondition() != null ? req.reportedCondition() : "DAMAGED")
                .append(" condition.");
        if (req.inspectionComments() != null && !req.inspectionComments().isBlank()) {
            sb.append(" Inspection notes: ").append(req.inspectionComments().trim());
        }
        if (req.discrepancyNotes() != null && !req.discrepancyNotes().isBlank()) {
            sb.append(" Discrepancies: ").append(req.discrepancyNotes().trim());
        }
        if (req.failedFunctionalChecks() != null && !req.failedFunctionalChecks().isEmpty()) {
            sb.append(" Failed functional checks: ").append(String.join("; ", req.failedFunctionalChecks()));
        }
        if (req.damagedChecklistItems() != null && !req.damagedChecklistItems().isEmpty()) {
            sb.append(" Physical findings: ").append(String.join("; ", req.damagedChecklistItems()));
        }
        if (req.evidenceFiles() != null && !req.evidenceFiles().isEmpty()) {
            sb.append(" Evidence files: ").append(String.join(", ", req.evidenceFiles()));
        }
        return sb.toString().trim();
    }

    public record AssetReturnMaintenanceRequest(
            String eventId,
            Long assetReturnId,
            String assetReturnReference,
            Long assetId,
            String assetTag,
            String assetName,
            String hardwareModel,
            Long departmentId,
            String departmentCode,
            String custodianSubjectId,
            String reportedCondition,
            String inspectionComments,
            String priority,
            String actorSubjectId,
            String correlationId,
            String discrepancyNotes,
            java.util.List<String> failedFunctionalChecks,
            java.util.List<String> damagedChecklistItems,
            java.util.List<String> evidenceFiles) {
    }

    public record AssetReturnInboxResult(
            String eventId,
            boolean duplicate,
            String outcome,
            Long maintenanceRequestId,
            String maintenanceRequestRef,
            String maintenanceStatus) {
    }
}

