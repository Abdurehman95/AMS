package com.asseterp.maintenance.inspection.domain;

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
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "maintenance_inspections")
public class MaintenanceInspection {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "maintenance_request_id", nullable = false)
    private MaintenanceRequest maintenanceRequest;

    @Column(name = "inspection_date", nullable = false)
    private Instant inspectionDate;

    @Column(name = "inspected_by_subject_id", nullable = false, length = 100)
    private String inspectedBySubjectId;

    @Column(name = "findings", nullable = false)
    private String findings;

    @Column(name = "condition_assessment", length = 30)
    private String conditionAssessment;

    @Column(name = "recommendation")
    private String recommendation;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected MaintenanceInspection() {
    }

    public static MaintenanceInspection record(
            MaintenanceRequest request,
            String inspectedBySubjectId,
            String findings,
            String conditionAssessment,
            String recommendation) {
        MaintenanceInspection inspection = new MaintenanceInspection();
        inspection.maintenanceRequest = Objects.requireNonNull(request, "request");
        inspection.inspectedBySubjectId = Objects.requireNonNull(inspectedBySubjectId, "inspectedBySubjectId");
        inspection.findings = Objects.requireNonNull(findings, "findings").trim();
        inspection.conditionAssessment = conditionAssessment != null ? conditionAssessment.trim() : null;
        inspection.recommendation = recommendation != null ? recommendation.trim() : null;
        Instant now = Instant.now();
        inspection.inspectionDate = now;
        inspection.createdAt = now;
        return inspection;
    }

    public Long getId() {
        return id;
    }

    public MaintenanceRequest getMaintenanceRequest() {
        return maintenanceRequest;
    }

    public Instant getInspectionDate() {
        return inspectionDate;
    }

    public String getInspectedBySubjectId() {
        return inspectedBySubjectId;
    }

    public String getFindings() {
        return findings;
    }

    public String getConditionAssessment() {
        return conditionAssessment;
    }

    public String getRecommendation() {
        return recommendation;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

