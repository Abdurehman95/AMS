package com.asseterp.maintenance.approval.domain;

import com.asseterp.common.persistence.AuditableEntity;
import com.asseterp.maintenance.diagnosis.domain.MaintenanceDiagnosis;
import com.asseterp.maintenance.diagnosis.domain.RepairClassification;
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
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "maintenance_approvals")
public class MaintenanceApproval extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "maintenance_request_id", nullable = false)
    private MaintenanceRequest maintenanceRequest;

    @Column(name = "requested_by_subject_id", nullable = false, length = 100)
    private String requestedBySubjectId;

    @Column(name = "approved_by_subject_id", length = 100)
    private String approvedBySubjectId;

    @Enumerated(EnumType.STRING)
    @Column(name = "approval_status", nullable = false, length = 30)
    private ApprovalStatus approvalStatus;

    @Column(name = "approval_remarks")
    private String approvalRemarks;

    @Column(name = "requested_at", nullable = false)
    private Instant requestedAt;

    @Column(name = "decided_at")
    private Instant decidedAt;

    @Column(name = "diagnosis_id")
    private Long diagnosisId;

    @Enumerated(EnumType.STRING)
    @Column(name = "repair_classification", length = 30)
    private RepairClassification repairClassification;

    @Column(name = "replacement_details")
    private String replacementDetails;

    @Column(name = "estimated_cost", precision = 19, scale = 2)
    private BigDecimal estimatedCost;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected MaintenanceApproval() {
    }

    public static MaintenanceApproval createPending(MaintenanceRequest request, String requestedBySubjectId, String remarks) {
        MaintenanceApproval approval = new MaintenanceApproval();
        approval.maintenanceRequest = Objects.requireNonNull(request, "request");
        approval.requestedBySubjectId = Objects.requireNonNull(requestedBySubjectId, "requestedBySubjectId");
        approval.approvalStatus = ApprovalStatus.PENDING;
        approval.approvalRemarks = remarks != null ? remarks.trim() : null;
        approval.requestedAt = Instant.now();
        return approval;
    }

    public static MaintenanceApproval createPendingForDiagnosis(
            MaintenanceRequest request,
            MaintenanceDiagnosis diagnosis,
            String requestedBySubjectId,
            String remarks) {
        MaintenanceApproval approval = createPending(request, requestedBySubjectId, remarks);
        if (diagnosis != null) {
            approval.diagnosisId = diagnosis.getId();
            approval.repairClassification = diagnosis.getRepairClassification();
            approval.replacementDetails = diagnosis.getReplacementDetails() != null
                    ? diagnosis.getReplacementDetails()
                    : diagnosis.getRecommendedAction();
            approval.estimatedCost = diagnosis.getEstimatedCost();
        }
        return approval;
    }

    public void approve(String managerSubjectId, String remarks) {
        this.approvalStatus = ApprovalStatus.APPROVED;
        this.approvedBySubjectId = Objects.requireNonNull(managerSubjectId, "managerSubjectId");
        this.decidedAt = Instant.now();
        this.approvalRemarks = remarks != null ? remarks.trim() : this.approvalRemarks;
    }

    public void reject(String managerSubjectId, String remarks) {
        this.approvalStatus = ApprovalStatus.REJECTED;
        this.approvedBySubjectId = Objects.requireNonNull(managerSubjectId, "managerSubjectId");
        this.decidedAt = Instant.now();
        this.approvalRemarks = Objects.requireNonNull(remarks, "remarks").trim();
    }

    public void cancel(String reason) {
        this.approvalStatus = ApprovalStatus.REJECTED;
        this.decidedAt = Instant.now();
        this.approvalRemarks = reason != null && !reason.isBlank()
                ? reason.trim()
                : "Cancelled with maintenance request";
    }

    public Long getId() {
        return id;
    }

    public MaintenanceRequest getMaintenanceRequest() {
        return maintenanceRequest;
    }

    public String getRequestedBySubjectId() {
        return requestedBySubjectId;
    }

    public String getApprovedBySubjectId() {
        return approvedBySubjectId;
    }

    public ApprovalStatus getApprovalStatus() {
        return approvalStatus;
    }

    public String getApprovalRemarks() {
        return approvalRemarks;
    }

    public Instant getRequestedAt() {
        return requestedAt;
    }

    public Instant getDecidedAt() {
        return decidedAt;
    }

    public Long getDiagnosisId() {
        return diagnosisId;
    }

    public RepairClassification getRepairClassification() {
        return repairClassification;
    }

    public String getReplacementDetails() {
        return replacementDetails;
    }

    public BigDecimal getEstimatedCost() {
        return estimatedCost;
    }

    public long getVersion() {
        return version;
    }
}

