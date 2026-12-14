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
        @NotBlank @Size(max = 100) String action,
        @NotBlank @Size(max = 100) String performedBySubjectId,
        Instant eventTimestamp,
        @Size(max = 100) String correlationId,
        @Size(max = 30) String result,
        Map<String, Object> details
) {
}

