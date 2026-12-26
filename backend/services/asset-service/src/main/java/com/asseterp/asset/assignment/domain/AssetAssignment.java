package com.asseterp.asset.assignment.domain;

import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.user.domain.UserAccount;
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
@Table(name = "asset_assignments")
public class AssetAssignment extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "department_id", nullable = false)
    private Department department;

    @Column(name = "custodian_subject_id", nullable = false, length = 100)
    private String custodianSubjectId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "custodian_user_id")
    private UserAccount custodianUser;

    @Column(name = "assigned_at", nullable = false)
    private Instant assignedAt;

    @Column(name = "confirmed_at")
    private Instant confirmedAt;

    @Column(name = "ended_at")
    private Instant endedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 25)
    private AssignmentStatus status;

    @Column(name = "assigned_by", nullable = false, length = 100)
    private String assignedBy;

    @Column(name = "end_reason")
    private String endReason;

    @Column(name = "transfer_request_id")
    private Long transferRequestId;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected AssetAssignment() {
    }

    public static AssetAssignment createPending(
            Asset asset,
            Department department,
            String custodianSubjectId,
            UserAccount custodianUser,
            String assignedBy) {
        AssetAssignment assignment = new AssetAssignment();
        assignment.asset = Objects.requireNonNull(asset, "asset");
        assignment.department = Objects.requireNonNull(department, "department");
        assignment.custodianSubjectId = Objects.requireNonNull(custodianSubjectId, "custodianSubjectId").trim();
        assignment.custodianUser = custodianUser;
        assignment.assignedAt = Instant.now();
        assignment.status = AssignmentStatus.PENDING_CONFIRMATION;
        assignment.assignedBy = Objects.requireNonNull(assignedBy, "assignedBy");
        return assignment;
    }

    public void confirmReceipt() {
        this.status = AssignmentStatus.ACTIVE;
        this.confirmedAt = Instant.now();
    }

    public void end(String reason) {
        this.status = AssignmentStatus.ENDED;
        this.endedAt = Instant.now();
        this.endReason = reason != null ? reason.trim() : null;
    }

    public void cancel(String reason) {
        this.status = AssignmentStatus.CANCELLED;
        this.endedAt = Instant.now();
        this.endReason = reason != null ? reason.trim() : null;
    }

    public void linkTransferRequest(Long transferRequestId) {
        this.transferRequestId = transferRequestId;
    }

    public Long getId() {
        return id;
    }

    public Asset getAsset() {
        return asset;
    }

    public Department getDepartment() {
        return department;
    }

    public String getCustodianSubjectId() {
        return custodianSubjectId;
    }

    public UserAccount getCustodianUser() {
        return custodianUser;
    }

    public Instant getAssignedAt() {
        return assignedAt;
    }

    public Instant getConfirmedAt() {
        return confirmedAt;
    }

    public Instant getEndedAt() {
        return endedAt;
    }

    public AssignmentStatus getStatus() {
        return status;
    }

    public String getAssignedBy() {
        return assignedBy;
    }

    public String getEndReason() {
        return endReason;
    }

    public Long getTransferRequestId() {
        return transferRequestId;
    }

    public long getVersion() {
        return version;
    }
}

