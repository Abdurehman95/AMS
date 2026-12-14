package com.asseterp.maintenance.request.domain;

import com.asseterp.common.persistence.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "maintenance_requests")
public class MaintenanceRequest extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "request_reference", nullable = false, unique = true, length = 50)
    private String requestReference;

    @Column(name = "asset_id", nullable = false)
    private Long assetId;

    @Column(name = "asset_tag_snapshot", length = 60)
    private String assetTagSnapshot;

    @Column(name = "requested_by_subject_id", nullable = false, length = 100)
    private String requestedBySubjectId;

    @Column(name = "request_date", nullable = false)
    private Instant requestDate;

    @Column(name = "problem_description", nullable = false)
    private String problemDescription;

    @Enumerated(EnumType.STRING)
    @Column(name = "priority", nullable = false, length = 20)
    private MaintenancePriority priority;

    @Column(name = "major_maintenance", nullable = false)
    private boolean majorMaintenance;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private MaintenanceStatus status;

    @Column(name = "assigned_technician_subject_id", length = 100)
    private String assignedTechnicianSubjectId;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "completion_notes")
    private String completionNotes;

    @Column(name = "total_material_cost", nullable = false, precision = 19, scale = 2)
    private BigDecimal totalMaterialCost = BigDecimal.ZERO;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected MaintenanceRequest() {
    }

    public static MaintenanceRequest create(
            String requestReference,
            Long assetId,
            String assetTagSnapshot,
            String requestedBySubjectId,
            String problemDescription,
            MaintenancePriority priority,
            boolean majorMaintenance) {
        MaintenanceRequest req = new MaintenanceRequest();
        req.requestReference = Objects.requireNonNull(requestReference, "requestReference").trim();
        req.assetId = Objects.requireNonNull(assetId, "assetId");
        req.assetTagSnapshot = assetTagSnapshot;
        req.requestedBySubjectId = Objects.requireNonNull(requestedBySubjectId, "requestedBySubjectId");
        req.requestDate = Instant.now();
        req.problemDescription = Objects.requireNonNull(problemDescription, "problemDescription").trim();
        req.priority = priority != null ? priority : MaintenancePriority.MEDIUM;
        req.majorMaintenance = majorMaintenance;
        req.status = MaintenanceStatus.REQUESTED;
        req.totalMaterialCost = BigDecimal.ZERO;
        return req;
    }

    public void assignTechnician(String technicianSubjectId) {
        this.assignedTechnicianSubjectId = Objects.requireNonNull(technicianSubjectId, "technicianSubjectId").trim();
        this.status = MaintenanceStatus.ASSIGNED;
    }

    public void markInspected() {
        this.status = MaintenanceStatus.INSPECTED;
    }

    public void markDiagnosed(boolean majorRepairRequired) {
        if (majorRepairRequired) {
            this.majorMaintenance = true;
        }
        this.status = MaintenanceStatus.DIAGNOSED;
    }

    public void submitForApproval() {
        this.majorMaintenance = true;
        this.status = MaintenanceStatus.PENDING_APPROVAL;
    }

    public void markApproved() {
        this.status = MaintenanceStatus.APPROVED;
    }

    public void markApprovalRejected() {
        this.status = MaintenanceStatus.APPROVAL_REJECTED;
    }

    public void startWork() {
        this.status = MaintenanceStatus.IN_PROGRESS;
    }

    public void addMaterialCost(BigDecimal additionalCost) {
        if (additionalCost != null) {
            this.totalMaterialCost = this.totalMaterialCost.add(additionalCost);
        }
    }

    public void complete(String notes) {
        this.status = MaintenanceStatus.COMPLETED;
        this.completedAt = Instant.now();
        this.completionNotes = notes != null ? notes.trim() : null;
    }

    public void cancel(String notes) {
        this.status = MaintenanceStatus.CANCELLED;
        this.completionNotes = notes != null ? notes.trim() : null;
    }

    public Long getId() {
        return id;
    }

    public String getRequestReference() {
        return requestReference;
    }

    public Long getAssetId() {
        return assetId;
    }

    public String getAssetTagSnapshot() {
        return assetTagSnapshot;
    }

    public String getRequestedBySubjectId() {
        return requestedBySubjectId;
    }

    public Instant getRequestDate() {
        return requestDate;
    }

    public String getProblemDescription() {
        return problemDescription;
    }

    public MaintenancePriority getPriority() {
        return priority;
    }

    public boolean isMajorMaintenance() {
        return majorMaintenance;
    }

    public MaintenanceStatus getStatus() {
        return status;
    }

    public String getAssignedTechnicianSubjectId() {
        return assignedTechnicianSubjectId;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public String getCompletionNotes() {
        return completionNotes;
    }

    public BigDecimal getTotalMaterialCost() {
        return totalMaterialCost;
    }

    public long getVersion() {
        return version;
    }
}

