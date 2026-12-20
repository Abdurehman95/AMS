package com.asseterp.asset.assetreturn.domain;

import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.assignment.domain.AssetAssignment;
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
@Table(name = "asset_returns")
public class AssetReturnRequest extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "assignment_id", nullable = false)
    private AssetAssignment assignment;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "department_id", nullable = false)
    private Department department;

    @Column(name = "requested_by_subject_id", nullable = false, length = 100)
    private String requestedBySubjectId;

    @Column(name = "requested_at", nullable = false)
    private Instant requestedAt;

    @Column(name = "return_reason", nullable = false)
    private String returnReason;

    @Enumerated(EnumType.STRING)
    @Column(name = "reported_condition", length = 30)
    private AssetCondition reportedCondition;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 25)
    private AssetReturnStatus status = AssetReturnStatus.PENDING_CONFIRMATION;

    @Column(name = "confirmed_by_subject_id", length = 100)
    private String confirmedBySubjectId;

    @Column(name = "confirmed_at")
    private Instant confirmedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "confirmed_condition", length = 30)
    private AssetCondition confirmedCondition;

    @Column(name = "confirmation_notes")
    private String confirmationNotes;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected AssetReturnRequest() {
    }

    public static AssetReturnRequest request(
            AssetAssignment assignment,
            String requestedBySubjectId,
            String returnReason,
            AssetCondition reportedCondition) {
        AssetReturnRequest entity = new AssetReturnRequest();
        entity.assignment = Objects.requireNonNull(assignment, "assignment");
        entity.asset = assignment.getAsset();
        entity.department = assignment.getDepartment();
        entity.requestedBySubjectId = Objects.requireNonNull(requestedBySubjectId, "requestedBySubjectId").trim();
        entity.requestedAt = Instant.now();
        entity.returnReason = Objects.requireNonNull(returnReason, "returnReason").trim();
        entity.reportedCondition = reportedCondition;
        entity.status = AssetReturnStatus.PENDING_CONFIRMATION;
        return entity;
    }

    public void confirm(String actorSubjectId, AssetCondition confirmedCondition, String notes) {
        this.status = AssetReturnStatus.CONFIRMED;
        this.confirmedBySubjectId = Objects.requireNonNull(actorSubjectId, "actorSubjectId").trim();
        this.confirmedAt = Instant.now();
        this.confirmedCondition = confirmedCondition;
        this.confirmationNotes = notes != null && !notes.isBlank() ? notes.trim() : null;
    }

    public void cancel(String actorSubjectId, String notes) {
        this.status = AssetReturnStatus.CANCELLED;
        this.confirmedBySubjectId = Objects.requireNonNull(actorSubjectId, "actorSubjectId").trim();
        this.confirmedAt = Instant.now();
        this.confirmationNotes = notes != null && !notes.isBlank() ? notes.trim() : null;
    }

    public Long getId() {
        return id;
    }

    public AssetAssignment getAssignment() {
        return assignment;
    }

    public Asset getAsset() {
        return asset;
    }

    public Department getDepartment() {
        return department;
    }

    public String getRequestedBySubjectId() {
        return requestedBySubjectId;
    }

    public Instant getRequestedAt() {
        return requestedAt;
    }

    public String getReturnReason() {
        return returnReason;
    }

    public AssetCondition getReportedCondition() {
        return reportedCondition;
    }

    public AssetReturnStatus getStatus() {
        return status;
    }

    public String getConfirmedBySubjectId() {
        return confirmedBySubjectId;
    }

    public Instant getConfirmedAt() {
        return confirmedAt;
    }

    public AssetCondition getConfirmedCondition() {
        return confirmedCondition;
    }

    public String getConfirmationNotes() {
        return confirmationNotes;
    }

    public long getVersion() {
        return version;
    }
}

