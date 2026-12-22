package com.asseterp.maintenance.audit;

import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.security.SecuritySubjectUtils;
import com.asseterp.maintenance.activity.application.MaintenanceActivityService;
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

@Component
public class AuditPublisher {

    private static final Logger log = LoggerFactory.getLogger(AuditPublisher.class);

    private final RestClient restClient;
    private final String reportingServiceUrl;
    private MaintenanceActivityService activityService;

    @Autowired(required = false)
    public void setActivityService(MaintenanceActivityService activityService) {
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
                "maintenance-service",
                entityType,
                entityId != null ? String.valueOf(entityId) : null,
                action,
                actor,
                Instant.now(),
                correlationId,
                "SUCCESS",
                details != null ? details : Map.of());

        if (activityService != null) {
            Long assetId = details != null && details.get("assetId") instanceof Number n ? n.longValue() : null;
            String reqRef = details != null && details.get("requestReference") != null
                    ? String.valueOf(details.get("requestReference")) : null;
            String tech = details != null && details.get("technicianSubjectId") != null
                    ? String.valueOf(details.get("technicianSubjectId")) : null;
            String summary = action.replace('_', ' ') + " (" + entityType
                    + (payload.entityId() != null ? " #" + payload.entityId() : "") + ")";
            activityService.record(payload.eventId(), action, actor, entityType,
                    payload.entityId(), reqRef, assetId, tech, actor, summary);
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

