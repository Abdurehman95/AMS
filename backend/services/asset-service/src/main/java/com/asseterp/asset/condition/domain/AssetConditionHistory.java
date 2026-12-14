package com.asseterp.asset.condition.domain;

import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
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
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "asset_condition_history")
public class AssetConditionHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @Enumerated(EnumType.STRING)
    @Column(name = "previous_condition", length = 20)
    private AssetCondition previousCondition;

    @Enumerated(EnumType.STRING)
    @Column(name = "new_condition", nullable = false, length = 20)
    private AssetCondition newCondition;

    @Column(name = "remarks", nullable = false)
    private String remarks;

    @Column(name = "changed_by_subject_id", nullable = false, length = 100)
    private String changedBySubjectId;

    @Column(name = "changed_at", nullable = false)
    private Instant changedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "source", nullable = false, length = 30)
    private ConditionChangeSource source;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected AssetConditionHistory() {
    }

    public static AssetConditionHistory record(
            Asset asset,
            AssetCondition previousCondition,
            AssetCondition newCondition,
            String remarks,
            String changedBySubjectId,
            ConditionChangeSource source) {
        AssetConditionHistory history = new AssetConditionHistory();
        history.asset = Objects.requireNonNull(asset, "asset");
        history.previousCondition = previousCondition;
        history.newCondition = Objects.requireNonNull(newCondition, "newCondition");
        history.remarks = Objects.requireNonNull(remarks, "remarks").trim();
        history.changedBySubjectId = Objects.requireNonNull(changedBySubjectId, "changedBySubjectId");
        Instant now = Instant.now();
        history.changedAt = now;
        history.createdAt = now;
        history.source = source != null ? source : ConditionChangeSource.MANUAL;
        return history;
    }

    public Long getId() {
        return id;
    }

    public Asset getAsset() {
        return asset;
    }

    public AssetCondition getPreviousCondition() {
        return previousCondition;
    }

    public AssetCondition getNewCondition() {
        return newCondition;
    }

    public String getRemarks() {
        return remarks;
    }

    public String getChangedBySubjectId() {
        return changedBySubjectId;
    }

    public Instant getChangedAt() {
        return changedAt;
    }

    public ConditionChangeSource getSource() {
        return source;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

