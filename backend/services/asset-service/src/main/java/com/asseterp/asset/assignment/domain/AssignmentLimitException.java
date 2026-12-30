package com.asseterp.asset.assignment.domain;

import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.common.persistence.AuditableEntity;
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
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "assignment_limit_exceptions")
public class AssignmentLimitException extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "exception_reference", nullable = false, unique = true, length = 50, updatable = false)
    private String exceptionReference;

    @Column(name = "custodian_subject_id", nullable = false, length = 100)
    private String custodianSubjectId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "department_id", nullable = false)
    private Department department;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_category_id", nullable = false)
    private AssetCategory assetCategory;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "asset_id")
    private Asset asset;

    @Column(name = "requested_by_subject_id", nullable = false, length = 100)
    private String requestedBySubjectId;

    @Column(name = "reason", nullable = false)
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 25)
    private AssignmentExceptionStatus status;

    @Column(name = "current_active_count", nullable = false)
    private int currentActiveCount;

    @Column(name = "policy_limit", nullable = false)
    private int policyLimit;

    @Column(name = "decided_by_subject_id", length = 100)
    private String decidedBySubjectId;

    @Column(name = "decided_at")
    private Instant decidedAt;

    @Column(name = "decision_notes")
    private String decisionNotes;

    @Column(name = "consumed_assignment_id")
    private Long consumedAssignmentId;

    @Column(name = "consumed_at")
    private Instant consumedAt;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected AssignmentLimitException() {
    }

    public static AssignmentLimitException create(
            String exceptionReference,
            String custodianSubjectId,
            Department department,
            AssetCategory assetCategory,
            Asset asset,
            String requestedBySubjectId,
            String reason,
            int currentActiveCount,
            int policyLimit) {
        AssignmentLimitException ex = new AssignmentLimitException();
        ex.exceptionReference = Objects.requireNonNull(exceptionReference, "exceptionReference").trim();
        ex.custodianSubjectId = Objects.requireNonNull(custodianSubjectId, "custodianSubjectId").trim();
        ex.department = Objects.requireNonNull(department, "department");
        ex.assetCategory = Objects.requireNonNull(assetCategory, "assetCategory");
        ex.asset = asset;
        ex.requestedBySubjectId = Objects.requireNonNull(requestedBySubjectId, "requestedBySubjectId").trim();
        ex.reason = Objects.requireNonNull(reason, "reason").trim();
        ex.status = AssignmentExceptionStatus.PENDING_APPROVAL;
        ex.currentActiveCount = currentActiveCount;
        ex.policyLimit = policyLimit;
        return ex;
    }

    public void approve(String managerSubjectId, String notes) {
        this.status = AssignmentExceptionStatus.APPROVED;
        this.decidedBySubjectId = Objects.requireNonNull(managerSubjectId, "managerSubjectId").trim();
        this.decidedAt = Instant.now();
        this.decisionNotes = notes != null && !notes.isBlank() ? notes.trim() : null;
    }

    public void reject(String managerSubjectId, String notes) {
        this.status = AssignmentExceptionStatus.REJECTED;
        this.decidedBySubjectId = Objects.requireNonNull(managerSubjectId, "managerSubjectId").trim();
        this.decidedAt = Instant.now();
        this.decisionNotes = Objects.requireNonNull(notes, "notes").trim();
    }

    public void markConsumed(Long assignmentId) {
        this.status = AssignmentExceptionStatus.CONSUMED;
        this.consumedAssignmentId = Objects.requireNonNull(assignmentId, "assignmentId");
        this.consumedAt = Instant.now();
    }

    public void cancel() {
        this.status = AssignmentExceptionStatus.CANCELLED;
    }

    public Long getId() { return id; }
    public String getExceptionReference() { return exceptionReference; }
    public String getCustodianSubjectId() { return custodianSubjectId; }
    public Department getDepartment() { return department; }
    public AssetCategory getAssetCategory() { return assetCategory; }
    public Asset getAsset() { return asset; }
    public String getRequestedBySubjectId() { return requestedBySubjectId; }
    public String getReason() { return reason; }
    public AssignmentExceptionStatus getStatus() { return status; }
    public int getCurrentActiveCount() { return currentActiveCount; }
    public int getPolicyLimit() { return policyLimit; }
    public String getDecidedBySubjectId() { return decidedBySubjectId; }
    public Instant getDecidedAt() { return decidedAt; }
    public String getDecisionNotes() { return decisionNotes; }
    public Long getConsumedAssignmentId() { return consumedAssignmentId; }
    public Instant getConsumedAt() { return consumedAt; }
    public long getVersion() { return version; }
}

