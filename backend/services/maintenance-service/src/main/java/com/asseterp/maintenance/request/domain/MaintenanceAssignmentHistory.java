package com.asseterp.maintenance.request.domain;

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

/**
 * Append-only audit record for every workshop technician assignment and reassignment.
 */
@Entity
@Table(name = "maintenance_assignment_history")
public class MaintenanceAssignmentHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "maintenance_request_id", nullable = false)
    private MaintenanceRequest maintenanceRequest;

    @Column(name = "previous_technician_subject_id", length = 100)
    private String previousTechnicianSubjectId;

    @Column(name = "assigned_technician_subject_id", nullable = false, length = 100)
    private String assignedTechnicianSubjectId;

    @Column(name = "assigned_by_subject_id", nullable = false, length = 100)
    private String assignedBySubjectId;

    @Column(name = "reason")
    private String reason;

    @Column(name = "assigned_at", nullable = false)
    private Instant assignedAt;

    protected MaintenanceAssignmentHistory() {
    }

    public static MaintenanceAssignmentHistory record(
            MaintenanceRequest request,
            String previousTechnicianSubjectId,
            String assignedTechnicianSubjectId,
            String assignedBySubjectId,
            String reason) {
        MaintenanceAssignmentHistory h = new MaintenanceAssignmentHistory();
        h.maintenanceRequest = Objects.requireNonNull(request, "request");
        h.previousTechnicianSubjectId = previousTechnicianSubjectId;
        h.assignedTechnicianSubjectId = Objects.requireNonNull(assignedTechnicianSubjectId, "assignedTechnicianSubjectId").trim();
        h.assignedBySubjectId = Objects.requireNonNull(assignedBySubjectId, "assignedBySubjectId").trim();
        h.reason = reason != null && !reason.isBlank() ? reason.trim() : null;
        h.assignedAt = Instant.now();
        return h;
    }

    public Long getId() {
        return id;
    }

    public MaintenanceRequest getMaintenanceRequest() {
        return maintenanceRequest;
    }

    public String getPreviousTechnicianSubjectId() {
        return previousTechnicianSubjectId;
    }

    public String getAssignedTechnicianSubjectId() {
        return assignedTechnicianSubjectId;
    }

    public String getAssignedBySubjectId() {
        return assignedBySubjectId;
    }

    public String getReason() {
        return reason;
    }

    public Instant getAssignedAt() {
        return assignedAt;
    }
}

