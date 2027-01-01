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

    @Column(name = "request_reference", nullable = false, unique = true, length = 50, updatable = false)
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

    @Column(name = "assigned_by_subject_id", length = 100)
    private String assignedBySubjectId;

    @Column(name = "assigned_at")
    private Instant assignedAt;

    @Column(name = "department_id")
    private Long departmentId;

    @Column(name = "department_code", length = 50)
    private String departmentCode;

    @Column(name = "custodian_subject_id", length = 100)
    private String custodianSubjectId;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "completion_notes")
    private String completionNotes;

    @Column(name = "repair_summary")
    private String repairSummary;

    @Column(name = "resulting_asset_condition", length = 20)
    private String resultingAssetCondition;

    @Column(name = "collection_location_id")
    private Long collectionLocationId;

    @Column(name = "collection_location_code", length = 50)
    private String collectionLocationCode;

    @Column(name = "collection_location_name", length = 160)
    private String collectionLocationName;

    @Column(name = "receipt_confirmed_at")
    private Instant receiptConfirmedAt;

    @Column(name = "receipt_confirmed_by_subject_id", length = 100)
    private String receiptConfirmedBySubjectId;

    @Column(name = "reopened_from_request_id")
    private Long reopenedFromRequestId;

    @Column(name = "asset_return_id")
    private Long assetReturnId;

    @Column(name = "asset_return_reference", length = 60)
    private String assetReturnReference;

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
        assignTechnician(technicianSubjectId, null);
    }

    public void assignTechnician(String technicianSubjectId, String assignedBySubjectId) {
        this.assignedTechnicianSubjectId = Objects.requireNonNull(technicianSubjectId, "technicianSubjectId").trim();
        this.assignedBySubjectId = assignedBySubjectId != null && !assignedBySubjectId.isBlank()
                ? assignedBySubjectId.trim()
                : this.assignedBySubjectId;
        this.assignedAt = Instant.now();
        if (this.status == MaintenanceStatus.REQUESTED) {
            this.status = MaintenanceStatus.ASSIGNED;
        }
    }

    public void setOwnershipContext(Long departmentId, String departmentCode, String custodianSubjectId) {
        this.departmentId = departmentId;
        this.departmentCode = departmentCode;
        this.custodianSubjectId = custodianSubjectId;
    }

    public void linkReopenedFrom(Long previousRequestId) {
        this.reopenedFromRequestId = previousRequestId;
    }

    public void linkAssetReturn(Long assetReturnId, String assetReturnReference) {
        this.assetReturnId = assetReturnId;
        this.assetReturnReference = assetReturnReference != null && !assetReturnReference.isBlank()
                ? assetReturnReference.trim() : null;
    }

    public void markInspected() {
        this.status = MaintenanceStatus.INSPECTED;
    }

    public void markDiagnosed(boolean majorRepairRequired) {
        this.majorMaintenance = majorRepairRequired;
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
        markReadyForCollection(null, notes, null);
    }

    public void markReadyForCollection(String summary, String notes, String resultingCondition) {
        markReadyForCollection(summary, notes, resultingCondition, null, null, null);
    }

    public void markReadyForCollection(
            String summary,
            String notes,
            String resultingCondition,
            Long collectionLocationId,
            String collectionLocationCode,
            String collectionLocationName) {
        this.status = MaintenanceStatus.READY_FOR_COLLECTION;
        this.completedAt = Instant.now();
        this.repairSummary = summary != null && !summary.isBlank() ? summary.trim() : null;
        this.completionNotes = notes != null ? notes.trim() : null;
        this.resultingAssetCondition = resultingCondition != null && !resultingCondition.isBlank()
                ? resultingCondition.trim()
                : null;
        this.collectionLocationId = collectionLocationId;
        this.collectionLocationCode = collectionLocationCode != null && !collectionLocationCode.isBlank()
                ? collectionLocationCode.trim()
                : null;
        this.collectionLocationName = collectionLocationName != null && !collectionLocationName.isBlank()
                ? collectionLocationName.trim()
                : null;
    }

    public void confirmReceipt(String custodianSubjectId) {
        this.status = MaintenanceStatus.CLOSED;
        this.receiptConfirmedAt = Instant.now();
        this.receiptConfirmedBySubjectId = Objects.requireNonNull(custodianSubjectId, "custodianSubjectId").trim();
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

    public String getAssignedBySubjectId() {
        return assignedBySubjectId;
    }

    public Instant getAssignedAt() {
        return assignedAt;
    }

    public Long getDepartmentId() {
        return departmentId;
    }

    public String getDepartmentCode() {
        return departmentCode;
    }

    public String getCustodianSubjectId() {
        return custodianSubjectId;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public String getCompletionNotes() {
        return completionNotes;
    }

    public String getRepairSummary() {
        return repairSummary;
    }

    public String getResultingAssetCondition() {
        return resultingAssetCondition;
    }

    public Long getCollectionLocationId() {
        return collectionLocationId;
    }

    public String getCollectionLocationCode() {
        return collectionLocationCode;
    }

    public String getCollectionLocationName() {
        return collectionLocationName;
    }

    public Instant getReceiptConfirmedAt() {
        return receiptConfirmedAt;
    }

    public String getReceiptConfirmedBySubjectId() {
        return receiptConfirmedBySubjectId;
    }

    public Long getReopenedFromRequestId() {
        return reopenedFromRequestId;
    }

    public Long getAssetReturnId() {
        return assetReturnId;
    }

    public String getAssetReturnReference() {
        return assetReturnReference;
    }

    public BigDecimal getTotalMaterialCost() {
        return totalMaterialCost;
    }

    public long getVersion() {
        return version;
    }
}

