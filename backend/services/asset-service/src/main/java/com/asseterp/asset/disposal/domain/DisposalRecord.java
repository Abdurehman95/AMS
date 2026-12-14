package com.asseterp.asset.disposal.domain;

import com.asseterp.asset.asset.domain.Asset;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;

@Entity
@Table(name = "disposal_records")
public class DisposalRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "disposal_request_id", nullable = false, unique = true)
    private AssetDisposalRequest disposalRequest;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false, unique = true)
    private Asset asset;

    @Column(name = "disposal_method", nullable = false, length = 50)
    private String disposalMethod;

    @Column(name = "disposal_date", nullable = false)
    private LocalDate disposalDate;

    @Column(name = "disposal_value", precision = 19, scale = 2)
    private BigDecimal disposalValue;

    @Column(name = "remarks")
    private String remarks;

    @Column(name = "recorded_by_subject_id", nullable = false, length = 100)
    private String recordedBySubjectId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected DisposalRecord() {
    }

    public static DisposalRecord record(
            AssetDisposalRequest disposalRequest,
            Asset asset,
            String disposalMethod,
            LocalDate disposalDate,
            BigDecimal disposalValue,
            String remarks,
            String recordedBySubjectId) {
        DisposalRecord record = new DisposalRecord();
        record.disposalRequest = Objects.requireNonNull(disposalRequest, "disposalRequest");
        record.asset = Objects.requireNonNull(asset, "asset");
        record.disposalMethod = Objects.requireNonNull(disposalMethod, "disposalMethod").trim();
        record.disposalDate = disposalDate != null ? disposalDate : LocalDate.now();
        record.disposalValue = disposalValue;
        record.remarks = remarks != null ? remarks.trim() : null;
        record.recordedBySubjectId = Objects.requireNonNull(recordedBySubjectId, "recordedBySubjectId");
        record.createdAt = Instant.now();
        return record;
    }

    public Long getId() {
        return id;
    }

    public AssetDisposalRequest getDisposalRequest() {
        return disposalRequest;
    }

    public Asset getAsset() {
        return asset;
    }

    public String getDisposalMethod() {
        return disposalMethod;
    }

    public LocalDate getDisposalDate() {
        return disposalDate;
    }

    public BigDecimal getDisposalValue() {
        return disposalValue;
    }

    public String getRemarks() {
        return remarks;
    }

    public String getRecordedBySubjectId() {
        return recordedBySubjectId;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

