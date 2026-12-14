package com.asseterp.maintenance.diagnosis.domain;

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
@Table(name = "maintenance_diagnoses")
public class MaintenanceDiagnosis {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "maintenance_request_id", nullable = false)
    private MaintenanceRequest maintenanceRequest;

    @Column(name = "diagnosed_by_subject_id", nullable = false, length = 100)
    private String diagnosedBySubjectId;

    @Column(name = "fault_description", nullable = false)
    private String faultDescription;

    @Column(name = "root_cause")
    private String rootCause;

    @Column(name = "recommended_action")
    private String recommendedAction;

    @Column(name = "major_repair_required", nullable = false)
    private boolean majorRepairRequired;

    @Column(name = "diagnosed_at", nullable = false)
    private Instant diagnosedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected MaintenanceDiagnosis() {
    }

    public static MaintenanceDiagnosis record(
            MaintenanceRequest request,
            String diagnosedBySubjectId,
            String faultDescription,
            String rootCause,
            String recommendedAction,
            boolean majorRepairRequired) {
        MaintenanceDiagnosis diagnosis = new MaintenanceDiagnosis();
        diagnosis.maintenanceRequest = Objects.requireNonNull(request, "request");
        diagnosis.diagnosedBySubjectId = Objects.requireNonNull(diagnosedBySubjectId, "diagnosedBySubjectId");
        diagnosis.faultDescription = Objects.requireNonNull(faultDescription, "faultDescription").trim();
        diagnosis.rootCause = rootCause != null ? rootCause.trim() : null;
        diagnosis.recommendedAction = recommendedAction != null ? recommendedAction.trim() : null;
        diagnosis.majorRepairRequired = majorRepairRequired;
        Instant now = Instant.now();
        diagnosis.diagnosedAt = now;
        diagnosis.createdAt = now;
        return diagnosis;
    }

    public Long getId() {
        return id;
    }

    public MaintenanceRequest getMaintenanceRequest() {
        return maintenanceRequest;
    }

    public String getDiagnosedBySubjectId() {
        return diagnosedBySubjectId;
    }

    public String getFaultDescription() {
        return faultDescription;
    }

    public String getRootCause() {
        return rootCause;
    }

    public String getRecommendedAction() {
        return recommendedAction;
    }

    public boolean isMajorRepairRequired() {
        return majorRepairRequired;
    }

    public Instant getDiagnosedAt() {
        return diagnosedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

