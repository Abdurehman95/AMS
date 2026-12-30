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
        String businessReference,
        String action,
        String performedBySubjectId,
        String employeeId,
        String actorRole,
        Instant eventTimestamp,
        String correlationId,
        String result,
        String reason,
        Map<String, Object> previousValues,
        Map<String, Object> newValues,
        Map<String, Object> metadata,
        Map<String, Object> details
) {
    public static AuditLogResponse from(AuditLog log) {
        return new AuditLogResponse(
                log.getId(),
                log.getEventId(),
                log.getServiceName(),
                log.getEntityType(),
                log.getEntityId(),
                log.getBusinessReference(),
                log.getAction(),
                log.getPerformedBySubjectId(),
                log.getEmployeeId(),
                log.getActorRole(),
                log.getEventTimestamp(),
                log.getCorrelationId(),
                log.getResult(),
                log.getReason(),
                log.getPreviousValues() != null ? log.getPreviousValues() : Map.of(),
                log.getNewValues() != null ? log.getNewValues() : Map.of(),
                log.getMetadata() != null ? log.getMetadata() : Map.of(),
                log.getDetails() != null ? log.getDetails() : Map.of());
    }
}
