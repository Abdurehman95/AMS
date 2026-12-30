package com.asseterp.reporting.audit.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.Map;

public record AuditEventRequest(
        @NotBlank @Size(max = 100) String eventId,
        @NotBlank @Size(max = 100) String serviceName,
        @NotBlank @Size(max = 100) String entityType,
        @Size(max = 100) String entityId,
        @Size(max = 100) String businessReference,
        @NotBlank @Size(max = 100) String action,
        @NotBlank @Size(max = 100) String performedBySubjectId,
        @Size(max = 100) String employeeId,
        @Size(max = 80) String actorRole,
        Instant eventTimestamp,
        @Size(max = 100) String correlationId,
        @Size(max = 30) String result,
        String reason,
        Map<String, Object> previousValues,
        Map<String, Object> newValues,
        Map<String, Object> metadata,
        Map<String, Object> details
) {
    public AuditEventRequest(
            String eventId,
            String serviceName,
            String entityType,
            String entityId,
            String action,
            String performedBySubjectId,
            Instant eventTimestamp,
            String correlationId,
            String result,
            Map<String, Object> details) {
        this(
                eventId, serviceName, entityType, entityId, null, action,
                performedBySubjectId, null, null, eventTimestamp, correlationId,
                result, null, Map.of(), Map.of(), Map.of(), details);
    }
}
