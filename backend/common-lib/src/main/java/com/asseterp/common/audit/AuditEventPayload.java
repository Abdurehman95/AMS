package com.asseterp.common.audit;

import java.time.Instant;
import java.util.Map;

/**
 * Standardized cross-service audit event contract shared by Asset Service,
 * Maintenance Service, and Reporting Service.
 */
public record AuditEventPayload(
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
    public AuditEventPayload(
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
                eventId,
                serviceName,
                entityType,
                entityId,
                null,
                action,
                performedBySubjectId,
                null,
                null,
                eventTimestamp,
                correlationId,
                result,
                null,
                Map.of(),
                Map.of(),
                Map.of(),
                details);
    }

    public static Builder builder() {
        return new Builder();
    }

    public static final class Builder {
        private String eventId;
        private String serviceName;
        private String entityType;
        private String entityId;
        private String businessReference;
        private String action;
        private String performedBySubjectId;
        private String employeeId;
        private String actorRole;
        private Instant eventTimestamp;
        private String correlationId;
        private String result = AuditResult.SUCCESS.name();
        private String reason;
        private Map<String, Object> previousValues = Map.of();
        private Map<String, Object> newValues = Map.of();
        private Map<String, Object> metadata = Map.of();
        private Map<String, Object> details = Map.of();

        public Builder eventId(String v) { this.eventId = v; return this; }
        public Builder serviceName(String v) { this.serviceName = v; return this; }
        public Builder entityType(String v) { this.entityType = v; return this; }
        public Builder entityId(String v) { this.entityId = v; return this; }
        public Builder businessReference(String v) { this.businessReference = v; return this; }
        public Builder action(String v) { this.action = v; return this; }
        public Builder performedBySubjectId(String v) { this.performedBySubjectId = v; return this; }
        public Builder employeeId(String v) { this.employeeId = v; return this; }
        public Builder actorRole(String v) { this.actorRole = v; return this; }
        public Builder eventTimestamp(Instant v) { this.eventTimestamp = v; return this; }
        public Builder correlationId(String v) { this.correlationId = v; return this; }
        public Builder result(AuditResult v) { this.result = v != null ? v.name() : AuditResult.SUCCESS.name(); return this; }
        public Builder result(String v) { this.result = AuditResult.normalize(v).name(); return this; }
        public Builder reason(String v) { this.reason = v; return this; }
        public Builder previousValues(Map<String, Object> v) { this.previousValues = v != null ? v : Map.of(); return this; }
        public Builder newValues(Map<String, Object> v) { this.newValues = v != null ? v : Map.of(); return this; }
        public Builder metadata(Map<String, Object> v) { this.metadata = v != null ? v : Map.of(); return this; }
        public Builder details(Map<String, Object> v) { this.details = v != null ? v : Map.of(); return this; }

        public AuditEventPayload build() {
            return new AuditEventPayload(
                    eventId,
                    serviceName,
                    entityType,
                    entityId,
                    businessReference,
                    action,
                    performedBySubjectId,
                    employeeId,
                    actorRole,
                    eventTimestamp,
                    correlationId,
                    AuditResult.normalize(result).name(),
                    reason,
                    AuditSanitizer.sanitizeMap(previousValues),
                    AuditSanitizer.sanitizeMap(newValues),
                    AuditSanitizer.sanitizeMap(metadata),
                    AuditSanitizer.sanitizeMap(details));
        }
    }
}

