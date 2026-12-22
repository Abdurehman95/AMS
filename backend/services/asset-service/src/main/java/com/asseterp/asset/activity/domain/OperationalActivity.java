package com.asseterp.asset.activity.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "operational_activities")
public class OperationalActivity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "event_id", nullable = false, unique = true, length = 80)
    private String eventId;

    @Column(name = "event_type", nullable = false, length = 60)
    private String eventType;

    @Column(name = "actor_subject_id", nullable = false, length = 100)
    private String actorSubjectId;

    @Enumerated(EnumType.STRING)
    @Column(name = "scope", nullable = false, length = 25)
    private ActivityScope scope;

    @Column(name = "entity_type", nullable = false, length = 50)
    private String entityType;

    @Column(name = "entity_id", nullable = false, length = 80)
    private String entityId;

    @Column(name = "resource_reference", length = 120)
    private String resourceReference;

    @Column(name = "target_subject_id", length = 100)
    private String targetSubjectId;

    @Column(name = "summary", nullable = false, length = 500)
    private String summary;

    @Column(name = "outcome", nullable = false, length = 20)
    private String outcome;

    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;

    protected OperationalActivity() {
    }

    public static OperationalActivity create(
            String eventType,
            String actorSubjectId,
            ActivityScope scope,
            String entityType,
            String entityId,
            String resourceReference,
            String targetSubjectId,
            String summary,
            String outcome) {
        OperationalActivity activity = new OperationalActivity();
        activity.eventId = UUID.randomUUID().toString();
        activity.eventType = Objects.requireNonNull(eventType, "eventType").trim();
        activity.actorSubjectId = (actorSubjectId == null || actorSubjectId.isBlank()) ? "system" : actorSubjectId.trim();
        activity.scope = Objects.requireNonNull(scope, "scope");
        activity.entityType = Objects.requireNonNull(entityType, "entityType").trim();
        activity.entityId = Objects.requireNonNull(entityId, "entityId").trim();
        activity.resourceReference = (resourceReference == null || resourceReference.isBlank()) ? null : resourceReference.trim();
        activity.targetSubjectId = (targetSubjectId == null || targetSubjectId.isBlank()) ? null : targetSubjectId.trim();
        String cleanSummary = Objects.requireNonNull(summary, "summary").trim();
        activity.summary = cleanSummary.length() > 500 ? cleanSummary.substring(0, 500) : cleanSummary;
        activity.outcome = (outcome == null || outcome.isBlank()) ? "SUCCESS" : outcome.trim();
        activity.occurredAt = Instant.now();
        return activity;
    }

    public Long getId() { return id; }
    public String getEventId() { return eventId; }
    public String getEventType() { return eventType; }
    public String getActorSubjectId() { return actorSubjectId; }
    public ActivityScope getScope() { return scope; }
    public String getEntityType() { return entityType; }
    public String getEntityId() { return entityId; }
    public String getResourceReference() { return resourceReference; }
    public String getTargetSubjectId() { return targetSubjectId; }
    public String getSummary() { return summary; }
    public String getOutcome() { return outcome; }
    public Instant getOccurredAt() { return occurredAt; }
}

