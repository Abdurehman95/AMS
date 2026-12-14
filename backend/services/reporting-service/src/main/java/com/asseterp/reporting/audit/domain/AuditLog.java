package com.asseterp.reporting.audit.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Map;
import java.util.Objects;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "audit_logs")
public class AuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "event_id", nullable = false, unique = true, length = 100)
    private String eventId;

    @Column(name = "service_name", nullable = false, length = 100)
    private String serviceName;

    @Column(name = "entity_type", nullable = false, length = 100)
    private String entityType;

    @Column(name = "entity_id", length = 100)
    private String entityId;

    @Column(name = "action", nullable = false, length = 100)
    private String action;

    @Column(name = "performed_by_subject_id", nullable = false, length = 100)
    private String performedBySubjectId;

    @Column(name = "event_timestamp", nullable = false)
    private Instant eventTimestamp;

    @Column(name = "correlation_id", length = 100)
    private String correlationId;

    @Column(name = "result", nullable = false, length = 30)
    private String result;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "details", columnDefinition = "jsonb")
    private Map<String, Object> details;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected AuditLog() {
    }

    public static AuditLog create(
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
        AuditLog log = new AuditLog();
        log.eventId = Objects.requireNonNull(eventId, "eventId");
        log.serviceName = Objects.requireNonNull(serviceName, "serviceName");
        log.entityType = Objects.requireNonNull(entityType, "entityType");
        log.entityId = entityId;
        log.action = Objects.requireNonNull(action, "action");
        log.performedBySubjectId = Objects.requireNonNull(performedBySubjectId, "performedBySubjectId");
        Instant now = Instant.now();
        log.eventTimestamp = eventTimestamp != null ? eventTimestamp : now;
        log.correlationId = correlationId;
        log.result = result != null && !result.isBlank() ? result : "SUCCESS";
        log.details = details;
        log.createdAt = now;
        return log;
    }

    public Long getId() {
        return id;
    }

    public String getEventId() {
        return eventId;
    }

    public String getServiceName() {
        return serviceName;
    }

    public String getEntityType() {
        return entityType;
    }

    public String getEntityId() {
        return entityId;
    }

    public String getAction() {
        return action;
    }

    public String getPerformedBySubjectId() {
        return performedBySubjectId;
    }

    public Instant getEventTimestamp() {
        return eventTimestamp;
    }

    public String getCorrelationId() {
        return correlationId;
    }

    public String getResult() {
        return result;
    }

    public Map<String, Object> getDetails() {
        return details;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

