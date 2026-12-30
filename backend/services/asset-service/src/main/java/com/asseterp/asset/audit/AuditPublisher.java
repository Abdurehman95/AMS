package com.asseterp.asset.audit;

import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.activity.domain.ActivityScope;
import com.asseterp.common.audit.AuditEventPayload;
import com.asseterp.common.audit.AuditResult;
import com.asseterp.common.audit.AuditSanitizer;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Writes standardized, sanitized audit events to the local transactional outbox table
 * inside the caller's database transaction so business mutations never silently lose audit records.
 */
@Component
public class AuditPublisher {

    private static final Logger log = LoggerFactory.getLogger(AuditPublisher.class);
    private static final String SERVICE_NAME = "asset-service";

    private final AuditOutboxEventRepository outboxRepository;
    private OperationalActivityService activityService;

    @Autowired(required = false)
    public void setActivityService(OperationalActivityService activityService) {
        this.activityService = activityService;
    }

    @Autowired
    public AuditPublisher(AuditOutboxEventRepository outboxRepository) {
        this.outboxRepository = outboxRepository;
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public void publish(String entityType, Object entityId, String action, Map<String, Object> details) {
        Map<String, Object> safeDetails = AuditSanitizer.sanitizeMap(details);
        publish(
                entityType,
                entityId,
                extractFirstString(safeDetails, "businessReference", "assetTag", "transferReference",
                        "disposalReference", "issueReference", "exceptionReference", "requestNumber",
                        "licenseCode", "productCode", "employeeCode", "taskReference", "offboardingReference", "code"),
                action,
                extractFirstString(safeDetails, "employeeId", "employeeCode"),
                AuditResult.normalize(extractFirstString(safeDetails, "result")),
                extractFirstString(safeDetails, "reason", "notes", "remarks"),
                extractMap(safeDetails, "previousValues"),
                extractMap(safeDetails, "newValues"),
                Map.of(),
                safeDetails);
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public void publishChange(
            String entityType,
            Object entityId,
            String businessReference,
            String action,
            String employeeId,
            AuditResult result,
            String reason,
            Map<String, Object> previousValues,
            Map<String, Object> newValues,
            Map<String, Object> metadata) {
        Map<String, Object> details = new LinkedHashMap<>();
        if (businessReference != null) details.put("businessReference", businessReference);
        if (reason != null) details.put("reason", reason);
        if (metadata != null) details.putAll(metadata);
        publish(
                entityType,
                entityId,
                businessReference,
                action,
                employeeId,
                result != null ? result : AuditResult.SUCCESS,
                reason,
                previousValues,
                newValues,
                metadata,
                details);
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public void publish(
            String entityType,
            Object entityId,
            String businessReference,
            String action,
            String employeeId,
            AuditResult result,
            String reason,
            Map<String, Object> previousValues,
            Map<String, Object> newValues,
            Map<String, Object> metadata,
            Map<String, Object> details) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String actor = auth != null && auth.isAuthenticated()
                ? SecuritySubjectUtils.requireSubject(auth)
                : "SYSTEM";
        String actorRole = resolveActorRole(auth);
        String correlationId = CorrelationIdHolder.getCurrentCorrelationId();
        String eventId = UUID.randomUUID().toString();
        Instant now = Instant.now();

        AuditEventPayload payload = AuditEventPayload.builder()
                .eventId(eventId)
                .serviceName(SERVICE_NAME)
                .entityType(entityType)
                .entityId(entityId != null ? String.valueOf(entityId) : null)
                .businessReference(businessReference)
                .action(action)
                .performedBySubjectId(actor)
                .employeeId(employeeId)
                .actorRole(actorRole)
                .eventTimestamp(now)
                .correlationId(correlationId)
                .result(result != null ? result : AuditResult.SUCCESS)
                .reason(reason)
                .previousValues(previousValues)
                .newValues(newValues)
                .metadata(metadata)
                .details(details)
                .build();

        if (activityService != null) {
            ActivityScope scope = inferScope(entityType, action);
            String ref = businessReference != null && !businessReference.isBlank()
                    ? businessReference
                    : extractResourceRef(payload.details(), entityType, entityId);
            String targetSubject = payload.details().get("custodianSubjectId") != null
                    ? String.valueOf(payload.details().get("custodianSubjectId"))
                    : (payload.details().get("requestedBy") != null ? String.valueOf(payload.details().get("requestedBy")) : null);
            String summary = action.replace('_', ' ') + " — " + (ref != null ? ref : entityType);
            activityService.record(action, scope, entityType, entityId, ref, targetSubject, summary);
        }

        if (outboxRepository != null) {
            outboxRepository.save(AuditOutboxEvent.pending(payload, toJsonMap(payload)));
        } else {
            log.info("AUDIT_LOCAL eventId={} entityType={} entityId={} ref={} action={} actor={} result={} correlationId={}",
                    eventId, entityType, payload.entityId(), businessReference, action, actor, payload.result(), correlationId);
        }
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public String publishDomainEvent(
            String destinationService,
            String entityType,
            Object entityId,
            String businessReference,
            String action,
            Map<String, Object> domainPayload) {
        String correlationId = CorrelationIdHolder.getCurrentCorrelationId();
        String eventId = UUID.randomUUID().toString();
        Map<String, Object> safePayload = new LinkedHashMap<>(AuditSanitizer.sanitizeMap(domainPayload));
        safePayload.put("eventId", eventId);
        safePayload.put("eventType", action);
        safePayload.put("sourceService", SERVICE_NAME);
        safePayload.put("destinationService", destinationService);
        safePayload.put("schemaVersion", 1);
        safePayload.put("occurredAt", Instant.now().toString());
        if (correlationId != null) {
            safePayload.put("correlationId", correlationId);
        }
        if (outboxRepository != null) {
            outboxRepository.save(AuditOutboxEvent.pendingDomain(
                    eventId,
                    SERVICE_NAME,
                    destinationService,
                    entityType,
                    entityId != null ? String.valueOf(entityId) : null,
                    businessReference,
                    action,
                    correlationId,
                    safePayload));
        } else {
            log.info("DOMAIN_OUTBOX_LOCAL eventId={} dest={} action={} entityType={} entityId={} correlationId={}",
                    eventId, destinationService, action, entityType, entityId, correlationId);
        }
        return eventId;
    }

    private static Map<String, Object> toJsonMap(AuditEventPayload p) {
        Map<String, Object> json = new LinkedHashMap<>();
        json.put("eventId", p.eventId());
        json.put("serviceName", p.serviceName());
        json.put("entityType", p.entityType());
        if (p.entityId() != null) json.put("entityId", p.entityId());
        if (p.businessReference() != null) json.put("businessReference", p.businessReference());
        json.put("action", p.action());
        json.put("performedBySubjectId", p.performedBySubjectId());
        if (p.employeeId() != null) json.put("employeeId", p.employeeId());
        if (p.actorRole() != null) json.put("actorRole", p.actorRole());
        json.put("eventTimestamp", p.eventTimestamp().toString());
        if (p.correlationId() != null) json.put("correlationId", p.correlationId());
        json.put("result", p.result());
        if (p.reason() != null) json.put("reason", p.reason());
        if (p.previousValues() != null && !p.previousValues().isEmpty()) json.put("previousValues", p.previousValues());
        if (p.newValues() != null && !p.newValues().isEmpty()) json.put("newValues", p.newValues());
        if (p.metadata() != null && !p.metadata().isEmpty()) json.put("metadata", p.metadata());
        json.put("details", p.details() != null ? p.details() : Map.of());
        return json;
    }

    private static String resolveActorRole(Authentication auth) {
        if (auth == null || !auth.isAuthenticated()) {
            return "SYSTEM";
        }
        List<String> roles = SecuritySubjectUtils.extractRoleNames(auth);
        return roles.isEmpty() ? null : String.join(",", roles);
    }

    private static String extractFirstString(Map<String, Object> map, String... keys) {
        if (map == null) return null;
        for (String key : keys) {
            Object val = map.get(key);
            if (val != null) {
                String str = String.valueOf(val).trim();
                if (!str.isEmpty()) return str;
            }
        }
        return null;
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> extractMap(Map<String, Object> map, String key) {
        if (map == null) return Map.of();
        Object val = map.get(key);
        if (val instanceof Map<?, ?> nested) {
            return (Map<String, Object>) nested;
        }
        return Map.of();
    }

    private static ActivityScope inferScope(String entityType, String action) {
        if (entityType == null) return ActivityScope.ASSET;
        return switch (entityType) {
            case "RECEIVING_RECORD", "RECEIVED_ITEM" -> ActivityScope.RECEIVING;
            case "ASSET_ASSIGNMENT", "ASSET_RETURN", "ONBOARDING_KIT_ISSUE" -> ActivityScope.CUSTODIAN;
            case "ASSET_TRANSFER", "DISPOSAL_REQUEST", "SOFTWARE_RENEWAL", "ASSIGNMENT_LIMIT_EXCEPTION" ->
                action != null && (action.contains("APPROVE") || action.contains("REJECT"))
                    ? ActivityScope.APPROVAL : ActivityScope.ASSET;
            case "DEPARTMENT", "EMPLOYEE", "ROLE", "USER_ACCOUNT", "USER_ROLE_ASSIGNMENT",
                 "OFFBOARDING_DEACTIVATION_TASK" -> ActivityScope.ADMIN;
            default -> ActivityScope.ASSET;
        };
    }

    private static String extractResourceRef(Map<String, Object> details, String entityType, Object entityId) {
        if (details != null) {
            for (String key : new String[]{"businessReference", "assetTag", "licenseCode", "productCode", "code", "requestReference"}) {
                if (details.get(key) != null) {
                    return String.valueOf(details.get(key));
                }
            }
        }
        return entityId != null ? entityType + " #" + entityId : entityType;
    }
}
