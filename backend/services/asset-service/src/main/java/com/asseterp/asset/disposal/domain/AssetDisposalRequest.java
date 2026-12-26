package com.asseterp.asset.disposal.domain;

import com.asseterp.asset.asset.domain.Asset;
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
import java.time.LocalDate;
import java.util.Objects;

@Entity
@Table(name = "asset_disposal_requests")
public class AssetDisposalRequest extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "disposal_reference", nullable = false, unique = true, length = 50, updatable = false)
    private String disposalReference;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @Column(name = "requested_by_subject_id", nullable = false, length = 100)
    private String requestedBySubjectId;

    @Column(name = "reason", nullable = false)
    private String reason;

    @Column(name = "requested_date", nullable = false)
    private LocalDate requestedDate;

    @Column(name = "submitted_at")
    private Instant submittedAt;

    @Column(name = "decided_by_subject_id", length = 100)
    private String decidedBySubjectId;

    @Column(name = "decided_at")
    private Instant decidedAt;

    @Column(name = "decision_notes")
    private String decisionNotes;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private DisposalRequestStatus status;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected AssetDisposalRequest() {
    }

    public static AssetDisposalRequest create(
            String disposalReference,
            Asset asset,
            String requestedBySubjectId,
            String reason,
            LocalDate requestedDate,
            boolean submitImmediately) {
        AssetDisposalRequest dr = new AssetDisposalRequest();
        dr.disposalReference = Objects.requireNonNull(disposalReference, "disposalReference").trim();
        dr.asset = Objects.requireNonNull(asset, "asset");
        dr.requestedBySubjectId = Objects.requireNonNull(requestedBySubjectId, "requestedBySubjectId");
        dr.reason = Objects.requireNonNull(reason, "reason").trim();
        dr.requestedDate = requestedDate != null ? requestedDate : LocalDate.now();
        if (submitImmediately) {
            dr.status = DisposalRequestStatus.PENDING_APPROVAL;
            dr.submittedAt = Instant.now();
        } else {
            dr.status = DisposalRequestStatus.DRAFT;
        }
        return dr;
    }

    public void submitForApproval() {
        this.status = DisposalRequestStatus.PENDING_APPROVAL;
        this.submittedAt = Instant.now();
    }

    public void approve(String managerSubjectId, String notes) {
        this.status = DisposalRequestStatus.APPROVED;
        this.decidedBySubjectId = Objects.requireNonNull(managerSubjectId, "managerSubjectId");
        this.decidedAt = Instant.now();
        this.decisionNotes = notes != null ? notes.trim() : null;
    }

    public void reject(String managerSubjectId, String notes) {
        this.status = DisposalRequestStatus.REJECTED;
        this.decidedBySubjectId = Objects.requireNonNull(managerSubjectId, "managerSubjectId");
        this.decidedAt = Instant.now();
        this.decisionNotes = notes != null ? notes.trim() : null;
    }

    public void markCompleted() {
        this.status = DisposalRequestStatus.COMPLETED;
    }

    public Long getId() {
        return id;
    }

    public String getDisposalReference() {
        return disposalReference;
    }

    public Asset getAsset() {
        return asset;
    }

    public String getRequestedBySubjectId() {
        return requestedBySubjectId;
    }

    public String getReason() {
        return reason;
    }

    public LocalDate getRequestedDate() {
        return requestedDate;
    }

    public Instant getSubmittedAt() {
        return submittedAt;
    }

    public String getDecidedBySubjectId() {
        return decidedBySubjectId;
    }

    public Instant getDecidedAt() {
        return decidedAt;
    }

    public String getDecisionNotes() {
        return decisionNotes;
    }

    public DisposalRequestStatus getStatus() {
        return status;
    }

    public long getVersion() {
        return version;
    }
}

