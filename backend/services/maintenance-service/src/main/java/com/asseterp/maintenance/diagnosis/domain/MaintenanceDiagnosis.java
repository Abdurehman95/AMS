package com.asseterp.maintenance.diagnosis.domain;

import com.asseterp.maintenance.request.domain.MaintenanceRequest;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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

    @Enumerated(EnumType.STRING)
    @Column(name = "repair_classification", nullable = false, length = 30)
    private RepairClassification repairClassification = RepairClassification.ROUTINE_REPAIR;

    @Column(name = "replacement_details")
    private String replacementDetails;

    @Column(name = "required_parts")
    private String requiredParts;

    @Column(name = "estimated_cost", precision = 19, scale = 2)
    private BigDecimal estimatedCost;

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
        return record(
                request,
                diagnosedBySubjectId,
                faultDescription,
                rootCause,
                recommendedAction,
                majorRepairRequired
                        ? RepairClassification.MAJOR_REPLACEMENT
                        : RepairClassification.ROUTINE_REPAIR,
                null,
                null,
                null);
    }

    public static MaintenanceDiagnosis record(
            MaintenanceRequest request,
            String diagnosedBySubjectId,
            String faultDescription,
            String rootCause,
            String recommendedAction,
            RepairClassification repairClassification,
            String replacementDetails,
            String requiredParts,
            BigDecimal estimatedCost) {
        MaintenanceDiagnosis diagnosis = new MaintenanceDiagnosis();
        RepairClassification resolved = repairClassification != null
                ? repairClassification
                : RepairClassification.ROUTINE_REPAIR;
        diagnosis.maintenanceRequest = Objects.requireNonNull(request, "request");
        diagnosis.diagnosedBySubjectId = Objects.requireNonNull(diagnosedBySubjectId, "diagnosedBySubjectId");
        diagnosis.faultDescription = Objects.requireNonNull(faultDescription, "faultDescription").trim();
        diagnosis.rootCause = rootCause != null && !rootCause.isBlank() ? rootCause.trim() : null;
        diagnosis.recommendedAction = recommendedAction != null && !recommendedAction.isBlank()
                ? recommendedAction.trim() : null;
        diagnosis.repairClassification = resolved;
        diagnosis.majorRepairRequired = resolved.requiresManagerApproval();
        diagnosis.replacementDetails = replacementDetails != null && !replacementDetails.isBlank()
                ? replacementDetails.trim() : null;
        diagnosis.requiredParts = requiredParts != null && !requiredParts.isBlank()
                ? requiredParts.trim() : null;
        diagnosis.estimatedCost = estimatedCost;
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

    public RepairClassification getRepairClassification() {
        return repairClassification != null ? repairClassification : RepairClassification.ROUTINE_REPAIR;
    }

    public String getReplacementDetails() {
        return replacementDetails;
    }

    public String getRequiredParts() {
        return requiredParts;
    }

    public BigDecimal getEstimatedCost() {
        return estimatedCost;
    }

    public Instant getDiagnosedAt() {
        return diagnosedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

