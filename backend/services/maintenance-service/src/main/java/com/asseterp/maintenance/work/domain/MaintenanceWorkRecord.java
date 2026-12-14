package com.asseterp.maintenance.work.domain;

import com.asseterp.maintenance.request.domain.MaintenanceRequest;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "maintenance_work_records")
public class MaintenanceWorkRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "maintenance_request_id", nullable = false)
    private MaintenanceRequest maintenanceRequest;

    @Column(name = "technician_subject_id", nullable = false, length = 100)
    private String technicianSubjectId;

    @Column(name = "work_description", nullable = false)
    private String workDescription;

    @Column(name = "work_started_at")
    private Instant workStartedAt;

    @Column(name = "work_completed_at")
    private Instant workCompletedAt;

    @Column(name = "work_result")
    private String workResult;

    @Column(name = "labor_cost", nullable = false, precision = 19, scale = 2)
    private BigDecimal laborCost = BigDecimal.ZERO;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected MaintenanceWorkRecord() {
    }

    public static MaintenanceWorkRecord record(
            MaintenanceRequest request,
            String technicianSubjectId,
            String workDescription,
            Instant workStartedAt,
            Instant workCompletedAt,
            String workResult,
            BigDecimal laborCost) {
        MaintenanceWorkRecord wr = new MaintenanceWorkRecord();
        wr.maintenanceRequest = Objects.requireNonNull(request, "request");
        wr.technicianSubjectId = Objects.requireNonNull(technicianSubjectId, "technicianSubjectId");
        wr.workDescription = Objects.requireNonNull(workDescription, "workDescription").trim();
        wr.workStartedAt = workStartedAt;
        wr.workCompletedAt = workCompletedAt;
        wr.workResult = workResult != null ? workResult.trim() : null;
        wr.laborCost = laborCost != null ? laborCost : BigDecimal.ZERO;
        wr.createdAt = Instant.now();
        return wr;
    }

    public Long getId() {
        return id;
    }

    public MaintenanceRequest getMaintenanceRequest() {
        return maintenanceRequest;
    }

    public String getTechnicianSubjectId() {
        return technicianSubjectId;
    }

    public String getWorkDescription() {
        return workDescription;
    }

    public Instant getWorkStartedAt() {
        return workStartedAt;
    }

    public Instant getWorkCompletedAt() {
        return workCompletedAt;
    }

    public String getWorkResult() {
        return workResult;
    }

    public BigDecimal getLaborCost() {
        return laborCost;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

