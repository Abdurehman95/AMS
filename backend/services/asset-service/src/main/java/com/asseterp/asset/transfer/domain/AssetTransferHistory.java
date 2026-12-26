package com.asseterp.asset.transfer.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "asset_transfer_history")
public class AssetTransferHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "transfer_request_id", nullable = false)
    private Long transferRequestId;

    @Column(name = "asset_id", nullable = false)
    private Long assetId;

    @Column(name = "transfer_reference", nullable = false, length = 50)
    private String transferReference;

    @Column(name = "actor_subject_id", nullable = false, length = 100)
    private String actorSubjectId;

    @Column(name = "action", nullable = false, length = 60)
    private String action;

    @Column(name = "previous_status", length = 30)
    private String previousStatus;

    @Column(name = "new_status", length = 30)
    private String newStatus;

    @Column(name = "remarks")
    private String remarks;

    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;

    protected AssetTransferHistory() {
    }

    public static AssetTransferHistory record(
            AssetTransferRequest transfer,
            String actorSubjectId,
            String action,
            String previousStatus,
            String newStatus,
            String remarks) {
        AssetTransferHistory entry = new AssetTransferHistory();
        entry.transferRequestId = Objects.requireNonNull(transfer.getId(), "transferRequestId");
        entry.assetId = Objects.requireNonNull(transfer.getAsset().getId(), "assetId");
        entry.transferReference = transfer.getTransferReference();
        entry.actorSubjectId = Objects.requireNonNull(actorSubjectId, "actorSubjectId");
        entry.action = Objects.requireNonNull(action, "action");
        entry.previousStatus = previousStatus;
        entry.newStatus = newStatus;
        entry.remarks = remarks != null && !remarks.isBlank() ? remarks.trim() : null;
        entry.occurredAt = Instant.now();
        return entry;
    }

    public Long getId() {
        return id;
    }

    public Long getTransferRequestId() {
        return transferRequestId;
    }

    public Long getAssetId() {
        return assetId;
    }

    public String getTransferReference() {
        return transferReference;
    }

    public String getActorSubjectId() {
        return actorSubjectId;
    }

    public String getAction() {
        return action;
    }

    public String getPreviousStatus() {
        return previousStatus;
    }

    public String getNewStatus() {
        return newStatus;
    }

    public String getRemarks() {
        return remarks;
    }

    public Instant getOccurredAt() {
        return occurredAt;
    }
}

