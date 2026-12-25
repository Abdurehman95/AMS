package com.asseterp.asset.software.domain;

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
@Table(name = "software_installations")
public class SoftwareInstallation extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "software_product_id", nullable = false)
    private SoftwareProduct softwareProduct;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "license_allocation_id")
    private LicenseAllocation licenseAllocation;

    @Column(name = "installed_version", length = 80)
    private String installedVersion;

    @Column(name = "installation_date", nullable = false)
    private LocalDate installationDate;

    @Column(name = "installed_by", length = 120)
    private String installedBy;

    @Enumerated(EnumType.STRING)
    @Column(name = "compliance_status", nullable = false, length = 30)
    private InstallationComplianceStatus complianceStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private InstallationStatus status = InstallationStatus.INSTALLED;

    @Column(name = "removed_at")
    private Instant removedAt;

    @Column(name = "removed_by", length = 100)
    private String removedBy;

    @Column(name = "notes")
    private String notes;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected SoftwareInstallation() {
    }

    public static SoftwareInstallation install(
            Asset asset,
            SoftwareProduct softwareProduct,
            LicenseAllocation licenseAllocation,
            String installedVersion,
            LocalDate installationDate,
            String installedBy,
            String notes) {
        SoftwareInstallation entity = new SoftwareInstallation();
        entity.asset = Objects.requireNonNull(asset, "asset");
        entity.softwareProduct = Objects.requireNonNull(softwareProduct, "softwareProduct");
        entity.licenseAllocation = licenseAllocation;
        entity.installedVersion = installedVersion != null && !installedVersion.isBlank()
                ? installedVersion.trim() : null;
        entity.installationDate = installationDate != null ? installationDate : LocalDate.now();
        entity.installedBy = installedBy != null && !installedBy.isBlank() ? installedBy.trim() : null;
        entity.status = InstallationStatus.INSTALLED;
        entity.complianceStatus = (licenseAllocation != null || !softwareProduct.isLicenseRequired())
                ? InstallationComplianceStatus.COMPLIANT
                : InstallationComplianceStatus.REVIEW_REQUIRED;
        entity.notes = notes != null && !notes.isBlank() ? notes.trim() : null;
        return entity;
    }

    public void applyComplianceEvaluation(
            LicenseAllocation resolvedAllocation,
            InstallationComplianceStatus resolvedStatus,
            String reasonNote) {
        if (this.status != InstallationStatus.INSTALLED) {
            return;
        }
        this.licenseAllocation = resolvedAllocation;
        this.complianceStatus = Objects.requireNonNull(resolvedStatus, "resolvedStatus");
        if (reasonNote != null && !reasonNote.isBlank()) {
            String trimmed = reasonNote.trim();
            if (this.notes == null || this.notes.isBlank()) {
                this.notes = trimmed;
            } else if (!this.notes.contains(trimmed)) {
                this.notes = this.notes + " | " + trimmed;
            }
        }
    }

    public void flagComplianceReview(String reasonNote) {
        applyComplianceEvaluation(null, InstallationComplianceStatus.REVIEW_REQUIRED, reasonNote);
    }

    public void remove(String actorSubjectId, String notes) {
        this.status = InstallationStatus.REMOVED;
        this.complianceStatus = InstallationComplianceStatus.REMOVED;
        this.removedBy = Objects.requireNonNull(actorSubjectId, "actorSubjectId").trim();
        this.removedAt = Instant.now();
        if (notes != null && !notes.isBlank()) {
            this.notes = notes.trim();
        }
    }

    public Long getId() {
        return id;
    }

    public Asset getAsset() {
        return asset;
    }

    public SoftwareProduct getSoftwareProduct() {
        return softwareProduct;
    }

    public LicenseAllocation getLicenseAllocation() {
        return licenseAllocation;
    }

    public String getInstalledVersion() {
        return installedVersion;
    }

    public LocalDate getInstallationDate() {
        return installationDate;
    }

    public String getInstalledBy() {
        return installedBy;
    }

    public InstallationComplianceStatus getComplianceStatus() {
        return complianceStatus;
    }

    public InstallationStatus getStatus() {
        return status;
    }

    public Instant getRemovedAt() {
        return removedAt;
    }

    public String getRemovedBy() {
        return removedBy;
    }

    public String getNotes() {
        return notes;
    }

    public long getVersion() {
        return version;
    }
}

