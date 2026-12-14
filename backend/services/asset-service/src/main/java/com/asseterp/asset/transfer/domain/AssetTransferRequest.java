package com.asseterp.asset.transfer.domain;

import com.asseterp.asset.asset.domain.Asset;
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
@Table(name = "asset_transfer_requests")
public class AssetTransferRequest extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "from_department_id", nullable = false)
    private Department fromDepartment;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "to_department_id", nullable = false)
    private Department toDepartment;

    @Column(name = "from_custodian_subject_id", length = 100)
    private String fromCustodianSubjectId;

    @Column(name = "to_custodian_subject_id", nullable = false, length = 100)
    private String toCustodianSubjectId;

    @Column(name = "requested_by_subject_id", nullable = false, length = 100)
    private String requestedBySubjectId;

    @Column(name = "reason", nullable = false)
    private String reason;

    @Column(name = "requested_at", nullable = false)
    private Instant requestedAt;

    @Column(name = "decided_by_subject_id", length = 100)
    private String decidedBySubjectId;

    @Column(name = "decided_at")
    private Instant decidedAt;

    @Column(name = "decision_notes")
    private String decisionNotes;

    @Column(name = "processed_at")
    private Instant processedAt;

    @Column(name = "received_at")
    private Instant receivedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 25)
    private TransferStatus status;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected AssetTransferRequest() {
    }

    public static AssetTransferRequest submit(
            Asset asset,
            Department fromDepartment,
            Department toDepartment,
            String fromCustodianSubjectId,
            String toCustodianSubjectId,
            String requestedBySubjectId,
            String reason) {
        AssetTransferRequest tr = new AssetTransferRequest();
        tr.asset = Objects.requireNonNull(asset, "asset");
        tr.fromDepartment = Objects.requireNonNull(fromDepartment, "fromDepartment");
        tr.toDepartment = Objects.requireNonNull(toDepartment, "toDepartment");
        tr.fromCustodianSubjectId = fromCustodianSubjectId;
        tr.toCustodianSubjectId = Objects.requireNonNull(toCustodianSubjectId, "toCustodianSubjectId").trim();
        tr.requestedBySubjectId = Objects.requireNonNull(requestedBySubjectId, "requestedBySubjectId");
        tr.reason = Objects.requireNonNull(reason, "reason").trim();
        tr.requestedAt = Instant.now();
        tr.status = TransferStatus.PENDING_APPROVAL;
        return tr;
    }

    public void approve(String managerSubjectId, String notes) {
        this.status = TransferStatus.APPROVED;
        this.decidedBySubjectId = Objects.requireNonNull(managerSubjectId, "managerSubjectId");
        this.decidedAt = Instant.now();
        this.decisionNotes = notes != null ? notes.trim() : null;
    }

    public void reject(String managerSubjectId, String notes) {
        this.status = TransferStatus.REJECTED;
        this.decidedBySubjectId = Objects.requireNonNull(managerSubjectId, "managerSubjectId");
        this.decidedAt = Instant.now();
        this.decisionNotes = notes != null ? notes.trim() : null;
    }

    public void markProcessed() {
        this.status = TransferStatus.PROCESSED;
        this.processedAt = Instant.now();
    }

    public void markReceived() {
        this.status = TransferStatus.RECEIVED;
        this.receivedAt = Instant.now();
    }

    public void cancel() {
        this.status = TransferStatus.CANCELLED;
    }

    public Long getId() {
        return id;
    }

    public Asset getAsset() {
        return asset;
    }

    public Department getFromDepartment() {
        return fromDepartment;
    }

    public Department getToDepartment() {
        return toDepartment;
    }

    public String getFromCustodianSubjectId() {
        return fromCustodianSubjectId;
    }

    public String getToCustodianSubjectId() {
        return toCustodianSubjectId;
    }

    public String getRequestedBySubjectId() {
        return requestedBySubjectId;
    }

    public String getReason() {
        return reason;
    }

    public Instant getRequestedAt() {
        return requestedAt;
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

    public Instant getProcessedAt() {
        return processedAt;
    }

    public Instant getReceivedAt() {
        return receivedAt;
    }

    public TransferStatus getStatus() {
        return status;
    }

    public long getVersion() {
        return version;
    }
}

