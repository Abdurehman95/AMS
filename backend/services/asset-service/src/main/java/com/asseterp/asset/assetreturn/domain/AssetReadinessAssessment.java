package com.asseterp.asset.assetreturn.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "asset_readiness_assessments")
public class AssetReadinessAssessment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_return_id", nullable = false, unique = true)
    private AssetReturnRequest assetReturn;

    @Column(name = "asset_id", nullable = false)
    private Long assetId;

    @Column(name = "assessed_by_subject_id", nullable = false, length = 100)
    private String assessedBySubjectId;

    @Column(name = "physical_usable", nullable = false)
    private boolean physicalUsable;

    @Enumerated(EnumType.STRING)
    @Column(name = "backup_status", nullable = false, length = 30)
    private ReadinessCheckStatus backupStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "data_wipe_status", nullable = false, length = 30)
    private ReadinessCheckStatus dataWipeStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "license_release_status", nullable = false, length = 30)
    private ReadinessCheckStatus licenseReleaseStatus;

    @Column(name = "accessories_reviewed", nullable = false)
    private boolean accessoriesReviewed;

    @Column(name = "readiness_comments")
    private String readinessComments;

    @Enumerated(EnumType.STRING)
    @Column(name = "readiness_result", nullable = false, length = 20)
    private ReadinessResult readinessResult;

    @Column(name = "assessed_at", nullable = false)
    private Instant assessedAt;

    protected AssetReadinessAssessment() {
    }

    public static AssetReadinessAssessment create(
            AssetReturnRequest assetReturn,
            Long assetId,
            String assessedBySubjectId,
            boolean physicalUsable,
            ReadinessCheckStatus backupStatus,
            ReadinessCheckStatus dataWipeStatus,
            ReadinessCheckStatus licenseReleaseStatus,
            boolean accessoriesReviewed,
            String readinessComments,
            ReadinessResult result) {
        AssetReadinessAssessment row = new AssetReadinessAssessment();
        row.assetReturn = Objects.requireNonNull(assetReturn, "assetReturn");
        row.assetId = Objects.requireNonNull(assetId, "assetId");
        row.apply(assessedBySubjectId, physicalUsable, backupStatus, dataWipeStatus,
                licenseReleaseStatus, accessoriesReviewed, readinessComments, result);
        return row;
    }

    public void apply(
            String assessedBySubjectId,
            boolean physicalUsable,
            ReadinessCheckStatus backupStatus,
            ReadinessCheckStatus dataWipeStatus,
            ReadinessCheckStatus licenseReleaseStatus,
            boolean accessoriesReviewed,
            String readinessComments,
            ReadinessResult result) {
        this.assessedBySubjectId = Objects.requireNonNull(assessedBySubjectId, "assessedBySubjectId");
        this.physicalUsable = physicalUsable;
        this.backupStatus = Objects.requireNonNull(backupStatus, "backupStatus");
        this.dataWipeStatus = Objects.requireNonNull(dataWipeStatus, "dataWipeStatus");
        this.licenseReleaseStatus = Objects.requireNonNull(licenseReleaseStatus, "licenseReleaseStatus");
        this.accessoriesReviewed = accessoriesReviewed;
        this.readinessComments = (readinessComments == null || readinessComments.isBlank())
                ? null : readinessComments.trim();
        this.readinessResult = Objects.requireNonNull(result, "result");
        this.assessedAt = Instant.now();
    }

    public Long getId() { return id; }
    public AssetReturnRequest getAssetReturn() { return assetReturn; }
    public Long getAssetId() { return assetId; }
    public String getAssessedBySubjectId() { return assessedBySubjectId; }
    public boolean isPhysicalUsable() { return physicalUsable; }
    public ReadinessCheckStatus getBackupStatus() { return backupStatus; }
    public ReadinessCheckStatus getDataWipeStatus() { return dataWipeStatus; }
    public ReadinessCheckStatus getLicenseReleaseStatus() { return licenseReleaseStatus; }
    public boolean isAccessoriesReviewed() { return accessoriesReviewed; }
    public String getReadinessComments() { return readinessComments; }
    public ReadinessResult getReadinessResult() { return readinessResult; }
    public Instant getAssessedAt() { return assessedAt; }
}

