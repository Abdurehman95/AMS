package com.asseterp.asset.location.domain;

import com.asseterp.asset.asset.domain.Asset;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "asset_location_history")
public class AssetLocationHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "previous_location_id")
    private Location previousLocation;

    @Column(name = "previous_location_name", length = 180)
    private String previousLocationName;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "new_location_id")
    private Location newLocation;

    @Column(name = "new_location_name", nullable = false, length = 180)
    private String newLocationName;

    @Column(name = "reason", nullable = false)
    private String reason;

    @Column(name = "effective_date", nullable = false)
    private Instant effectiveDate;

    @Column(name = "moved_by_subject_id", nullable = false, length = 100)
    private String movedBySubjectId;

    @Column(name = "transfer_request_id")
    private Long transferRequestId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected AssetLocationHistory() {
    }

    public static AssetLocationHistory create(
            Asset asset,
            Location previousLocation,
            String previousLocationName,
            Location newLocation,
            String newLocationName,
            String reason,
            String movedBySubjectId,
            Long transferRequestId) {
        AssetLocationHistory h = new AssetLocationHistory();
        h.asset = Objects.requireNonNull(asset, "asset");
        h.previousLocation = previousLocation;
        h.previousLocationName = previousLocationName;
        h.newLocation = newLocation;
        h.newLocationName = Objects.requireNonNull(newLocationName, "newLocationName");
        h.reason = Objects.requireNonNull(reason, "reason").trim();
        Instant now = Instant.now();
        h.effectiveDate = now;
        h.movedBySubjectId = Objects.requireNonNull(movedBySubjectId, "movedBySubjectId");
        h.transferRequestId = transferRequestId;
        h.createdAt = now;
        return h;
    }

    public Long getId() { return id; }
    public Asset getAsset() { return asset; }
    public Location getPreviousLocation() { return previousLocation; }
    public String getPreviousLocationName() { return previousLocationName; }
    public Location getNewLocation() { return newLocation; }
    public String getNewLocationName() { return newLocationName; }
    public String getReason() { return reason; }
    public Instant getEffectiveDate() { return effectiveDate; }
    public String getMovedBySubjectId() { return movedBySubjectId; }
    public Long getTransferRequestId() { return transferRequestId; }
    public Instant getCreatedAt() { return createdAt; }
}

