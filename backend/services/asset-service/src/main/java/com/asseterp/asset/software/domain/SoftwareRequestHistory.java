package com.asseterp.asset.software.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "software_request_history")
public class SoftwareRequestHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "software_request_id", nullable = false)
    private SoftwareRequest softwareRequest;

    @Column(name = "actor_subject_id", nullable = false, length = 100)
    private String actorSubjectId;

    @Column(name = "action", nullable = false, length = 60)
    private String action;

    @Column(name = "previous_status", length = 40)
    private String previousStatus;

    @Column(name = "new_status", length = 40)
    private String newStatus;

    @Column(name = "remarks")
    private String remarks;

    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;

    protected SoftwareRequestHistory() {
    }

    public static SoftwareRequestHistory record(
            SoftwareRequest softwareRequest,
            String actorSubjectId,
            String action,
            String previousStatus,
            String newStatus,
            String remarks) {
        SoftwareRequestHistory h = new SoftwareRequestHistory();
        h.softwareRequest = Objects.requireNonNull(softwareRequest, "softwareRequest");
        h.actorSubjectId = Objects.requireNonNull(actorSubjectId, "actorSubjectId").trim();
        h.action = Objects.requireNonNull(action, "action").trim();
        h.previousStatus = previousStatus;
        h.newStatus = newStatus;
        h.remarks = (remarks == null || remarks.isBlank()) ? null : remarks.trim();
        h.occurredAt = Instant.now();
        return h;
    }

    public Long getId() { return id; }
    public SoftwareRequest getSoftwareRequest() { return softwareRequest; }
    public String getActorSubjectId() { return actorSubjectId; }
    public String getAction() { return action; }
    public String getPreviousStatus() { return previousStatus; }
    public String getNewStatus() { return newStatus; }
    public String getRemarks() { return remarks; }
    public Instant getOccurredAt() { return occurredAt; }
}

