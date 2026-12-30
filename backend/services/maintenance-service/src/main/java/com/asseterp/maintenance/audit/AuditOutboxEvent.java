package com.asseterp.maintenance.audit;

import com.asseterp.common.audit.AuditEventPayload;
import com.asseterp.common.audit.AuditOutboxStatus;
import com.asseterp.common.audit.OutboxEventCategory;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
@Table(name = "audit_outbox_events")
public class AuditOutboxEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "event_id", nullable = false, unique = true, length = 100)
    private String eventId;

    @Column(name = "service_name", nullable = false, length = 100)
    private String serviceName;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_category", nullable = false, length = 20)
    private OutboxEventCategory eventCategory = OutboxEventCategory.AUDIT;

    @Column(name = "destination_service", nullable = false, length = 60)
    private String destinationService = "reporting-service";

    @Column(name = "entity_type", nullable = false, length = 100)
    private String entityType;

    @Column(name = "entity_id", length = 100)
    private String entityId;

    @Column(name = "business_reference", length = 100)
    private String businessReference;

    @Column(name = "action", nullable = false, length = 100)
    private String action;

    @Column(name = "correlation_id", length = 100)
    private String correlationId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "payload", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> payload;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private AuditOutboxStatus status = AuditOutboxStatus.PENDING;

    @Column(name = "attempt_count", nullable = false)
    private int attemptCount = 0;

    @Column(name = "next_attempt_at", nullable = false)
    private Instant nextAttemptAt;

    @Column(name = "last_attempt_at")
    private Instant lastAttemptAt;

    @Column(name = "last_error")
    private String lastError;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "delivered_at")
    private Instant deliveredAt;

    protected AuditOutboxEvent() {
    }

    public static AuditOutboxEvent pending(AuditEventPayload event, Map<String, Object> serializedPayload) {
        AuditOutboxEvent row = new AuditOutboxEvent();
        Instant now = Instant.now();
        row.eventId = Objects.requireNonNull(event.eventId(), "eventId");
        row.serviceName = Objects.requireNonNull(event.serviceName(), "serviceName");
        row.eventCategory = OutboxEventCategory.AUDIT;
        row.destinationService = "reporting-service";
        row.entityType = Objects.requireNonNull(event.entityType(), "entityType");
        row.entityId = event.entityId();
        row.businessReference = event.businessReference();
        row.action = Objects.requireNonNull(event.action(), "action");
        row.correlationId = event.correlationId();
        row.payload = Objects.requireNonNull(serializedPayload, "payload");
        row.status = AuditOutboxStatus.PENDING;
        row.attemptCount = 0;
        row.nextAttemptAt = now;
        row.createdAt = now;
        row.updatedAt = now;
        return row;
    }

    public static AuditOutboxEvent pendingDomain(
            String eventId,
            String sourceService,
            String destinationService,
            String entityType,
            String entityId,
            String businessReference,
            String action,
            String correlationId,
            Map<String, Object> payload) {
        AuditOutboxEvent row = new AuditOutboxEvent();
        Instant now = Instant.now();
        row.eventId = Objects.requireNonNull(eventId, "eventId");
        row.serviceName = Objects.requireNonNull(sourceService, "sourceService");
        row.eventCategory = OutboxEventCategory.DOMAIN;
        row.destinationService = Objects.requireNonNull(destinationService, "destinationService");
        row.entityType = Objects.requireNonNull(entityType, "entityType");
        row.entityId = entityId;
        row.businessReference = businessReference;
        row.action = Objects.requireNonNull(action, "action");
        row.correlationId = correlationId;
        row.payload = Objects.requireNonNull(payload, "payload");
        row.status = AuditOutboxStatus.PENDING;
        row.attemptCount = 0;
        row.nextAttemptAt = now;
        row.createdAt = now;
        row.updatedAt = now;
        return row;
    }

    public void markDelivered(Instant now) {
        this.status = AuditOutboxStatus.DELIVERED;
        this.lastAttemptAt = now;
        this.deliveredAt = now;
        this.updatedAt = now;
        this.lastError = null;
    }

    public void recordFailure(Instant now, Instant nextAttempt, String error, int maxAttempts) {
        this.attemptCount += 1;
        this.lastAttemptAt = now;
        this.lastError = error;
        this.updatedAt = now;
        if (this.attemptCount >= maxAttempts) {
            this.status = AuditOutboxStatus.FAILED;
        } else {
            this.status = AuditOutboxStatus.PENDING;
            this.nextAttemptAt = nextAttempt;
        }
    }

    public void scheduleImmediateRetry(Instant now) {
        this.status = AuditOutboxStatus.PENDING;
        this.attemptCount = 0;
        this.nextAttemptAt = now;
        this.updatedAt = now;
        this.lastError = null;
    }

    public Long getId() { return id; }
    public String getEventId() { return eventId; }
    public String getServiceName() { return serviceName; }
    public OutboxEventCategory getEventCategory() { return eventCategory; }
    public String getDestinationService() { return destinationService; }
    public String getEntityType() { return entityType; }
    public String getEntityId() { return entityId; }
    public String getBusinessReference() { return businessReference; }
    public String getAction() { return action; }
    public String getCorrelationId() { return correlationId; }
    public Map<String, Object> getPayload() { return payload; }
    public AuditOutboxStatus getStatus() { return status; }
    public int getAttemptCount() { return attemptCount; }
    public Instant getNextAttemptAt() { return nextAttemptAt; }
    public Instant getLastAttemptAt() { return lastAttemptAt; }
    public String getLastError() { return lastError; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeliveredAt() { return deliveredAt; }
}

