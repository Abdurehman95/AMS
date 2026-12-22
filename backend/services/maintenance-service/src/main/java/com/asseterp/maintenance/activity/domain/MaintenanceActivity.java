package com.asseterp.maintenance.activity.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "maintenance_activities")
public class MaintenanceActivity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "event_id", nullable = false, unique = true, length = 80)
    private String eventId;

    @Column(name = "event_type", nullable = false, length = 60)
    private String eventType;

    @Column(name = "actor_subject_id", nullable = false, length = 100)
    private String actorSubjectId;

    @Column(name = "entity_type", nullable = false, length = 50)
    private String entityType;

    @Column(name = "entity_id", nullable = false, length = 80)
    private String entityId;

    @Column(name = "request_reference", length = 100)
    private String requestReference;

    @Column(name = "asset_id")
    private Long assetId;

    @Column(name = "technician_subject_id", length = 100)
    private String technicianSubjectId;

    @Column(name = "requester_subject_id", length = 100)
    private String requesterSubjectId;

    @Column(name = "summary", nullable = false, length = 500)
    private String summary;

    @Column(name = "outcome", nullable = false, length = 20)
    private String outcome;

    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;

    protected MaintenanceActivity() {
    }

    public static MaintenanceActivity create(
            String eventId,
            String eventType,
            String actorSubjectId,
            String entityType,
            String entityId,
            String requestReference,
            Long assetId,
            String technicianSubjectId,
            String requesterSubjectId,
            String summary) {
        MaintenanceActivity a = new MaintenanceActivity();
        a.eventId = (eventId == null || eventId.isBlank()) ? UUID.randomUUID().toString() : eventId;
        a.eventType = Objects.requireNonNull(eventType, "eventType");
        a.actorSubjectId = (actorSubjectId == null || actorSubjectId.isBlank()) ? "SYSTEM" : actorSubjectId;
        a.entityType = Objects.requireNonNull(entityType, "entityType");
        a.entityId = entityId != null ? entityId : "0";
        a.requestReference = requestReference;
        a.assetId = assetId;
        a.technicianSubjectId = technicianSubjectId;
        a.requesterSubjectId = requesterSubjectId;
        String cleanSummary = Objects.requireNonNull(summary, "summary");
        a.summary = cleanSummary.length() > 500 ? cleanSummary.substring(0, 500) : cleanSummary;
        a.outcome = "SUCCESS";
        a.occurredAt = Instant.now();
        return a;
    }

    public Long getId() { return id; }
    public String getEventId() { return eventId; }
    public String getEventType() { return eventType; }
    public String getActorSubjectId() { return actorSubjectId; }
    public String getEntityType() { return entityType; }
    public String getEntityId() { return entityId; }
    public String getRequestReference() { return requestReference; }
    public Long getAssetId() { return assetId; }
    public String getTechnicianSubjectId() { return technicianSubjectId; }
    public String getRequesterSubjectId() { return requesterSubjectId; }
    public String getSummary() { return summary; }
    public String getOutcome() { return outcome; }
    public Instant getOccurredAt() { return occurredAt; }
}

