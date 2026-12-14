package com.asseterp.reporting.audit.api.dto;

import com.asseterp.reporting.audit.domain.AuditLog;
import java.time.Instant;
import java.util.Map;

public record AuditLogResponse(
        Long id,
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
    public static AuditLogResponse from(AuditLog log) {
        return new AuditLogResponse(
                log.getId(),
                log.getEventId(),
                log.getServiceName(),
                log.getEntityType(),
                log.getEntityId(),
                log.getAction(),
                log.getPerformedBySubjectId(),
                log.getEventTimestamp(),
                log.getCorrelationId(),
                log.getResult(),
                log.getDetails());
    }
}

