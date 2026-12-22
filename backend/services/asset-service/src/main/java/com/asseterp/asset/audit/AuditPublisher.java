package com.asseterp.asset.audit;

import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.activity.domain.ActivityScope;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Emits structured audit events from asset-service to reporting-service via REST.
 */
@Component
public class AuditPublisher {

    private static final Logger log = LoggerFactory.getLogger(AuditPublisher.class);

    private final RestClient restClient;
    private final String reportingServiceUrl;
    private OperationalActivityService activityService;

    @Autowired(required = false)
    public void setActivityService(OperationalActivityService activityService) {
        this.activityService = activityService;
    }

    public AuditPublisher(
            RestClient.Builder restClientBuilder,
            @Value("${asseterp.integration.reporting-service-url:http://localhost:8083}") String reportingServiceUrl) {
        this.restClient = restClientBuilder.build();
        this.reportingServiceUrl = reportingServiceUrl;
    }

    public void publish(String entityType, Object entityId, String action, Map<String, Object> details) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String actor = auth != null && auth.isAuthenticated()
                ? SecuritySubjectUtils.requireSubject(auth)
                : "SYSTEM";
        String token = SecuritySubjectUtils.extractTokenValue(auth);
        String correlationId = CorrelationIdHolder.getCurrentCorrelationId();

        AuditEventPayload payload = new AuditEventPayload(
                UUID.randomUUID().toString(),
                "asset-service",
                entityType,
                entityId != null ? String.valueOf(entityId) : null,
                action,
                actor,
                Instant.now(),
                correlationId,
                "SUCCESS",
                details != null ? details : Map.of());

        if (activityService != null) {
            ActivityScope scope = inferScope(entityType, action);
            String ref = extractResourceRef(details, entityType, entityId);
            String targetSubject = details != null && details.get("custodianSubjectId") != null
                    ? String.valueOf(details.get("custodianSubjectId"))
                    : (details != null && details.get("requestedBy") != null ? String.valueOf(details.get("requestedBy")) : null);
            String summary = action.replace('_', ' ') + " — " + (ref != null ? ref : entityType);
            activityService.record(action, scope, entityType, entityId, ref, targetSubject, summary);
        }

        if (token == null || token.isBlank()) {
            log.info("AUDIT_LOCAL eventId={} entityType={} entityId={} action={} actor={} correlationId={}",
                    payload.eventId(), entityType, payload.entityId(), action, actor, correlationId);
            return;
        }

        try {
            restClient.post()
                    .uri(reportingServiceUrl + "/internal/v1/audit/events")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                    .header(CorrelationIdHolder.HEADER_NAME, correlationId != null ? correlationId : payload.eventId())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            log.warn("Audit delivery deferred/unavailable eventId={} entityType={} entityId={} action={}: {}",
                    payload.eventId(), entityType, payload.entityId(), action, ex.getMessage());
        }
    }

    private static ActivityScope inferScope(String entityType, String action) {
        if (entityType == null) return ActivityScope.ASSET;
        return switch (entityType) {
            case "RECEIVING_RECORD", "RECEIVED_ITEM" -> ActivityScope.RECEIVING;
            case "ASSET_ASSIGNMENT", "ASSET_RETURN" -> ActivityScope.CUSTODIAN;
            case "ASSET_TRANSFER", "DISPOSAL_REQUEST", "SOFTWARE_RENEWAL" ->
                action != null && (action.contains("APPROVE") || action.contains("REJECT"))
                    ? ActivityScope.APPROVAL : ActivityScope.ASSET;
            case "DEPARTMENT", "EMPLOYEE", "ROLE", "USER_ACCOUNT", "USER_ROLE_ASSIGNMENT" -> ActivityScope.ADMIN;
            default -> ActivityScope.ASSET;
        };
    }

    private static String extractResourceRef(Map<String, Object> details, String entityType, Object entityId) {
        if (details != null) {
            for (String key : new String[]{"assetTag", "licenseCode", "productCode", "code", "requestReference"}) {
                if (details.get(key) != null) {
                    return String.valueOf(details.get(key));
                }
            }
        }
        return entityId != null ? entityType + " #" + entityId : entityType;
    }

    public record AuditEventPayload(
            String eventId,
            String serviceName,
            String entityType,
            String entityId,
            String action,
            String performedBySubjectId,
            Instant eventTimestamp,
            String correlationId,
            String result,
            Map<String, Object> details
    ) {
    }
}

