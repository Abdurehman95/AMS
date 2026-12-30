package com.asseterp.asset.software.domain;

import com.asseterp.asset.receiving.domain.ReceivedItem;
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
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Locale;
import java.util.Objects;

@Entity
@Table(name = "software_licenses")
public class SoftwareLicense extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "license_code", nullable = false, unique = true, length = 50, updatable = false)
    private String licenseCode;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "software_product_id", nullable = false)
    private SoftwareProduct softwareProduct;

    @Column(name = "license_name", nullable = false, length = 200)
    private String licenseName;

    @Column(name = "vendor", length = 150)
    private String vendor;

    @Enumerated(EnumType.STRING)
    @Column(name = "license_type", nullable = false, length = 40)
    private SoftwareLicenseType licenseType;

    @Enumerated(EnumType.STRING)
    @Column(name = "licensing_model", nullable = false, length = 40)
    private LicensingModel licensingModel;

    @Column(name = "purchased_quantity", nullable = false)
    private Integer purchasedQuantity;

    @Column(name = "allocated_quantity", nullable = false)
    private Integer allocatedQuantity = 0;

    @Column(name = "reserved_quantity", nullable = false)
    private Integer reservedQuantity = 0;

    @Column(name = "purchase_date")
    private LocalDate purchaseDate;

    @Column(name = "expiration_date")
    private LocalDate expirationDate;

    @Column(name = "purchase_cost", precision = 14, scale = 2)
    private BigDecimal purchaseCost;

    @Column(name = "contract_reference", length = 150)
    private String contractReference;

    @Column(name = "license_key_masked", length = 255)
    private String licenseKeyMasked;

    @Column(name = "license_key_secret")
    private String licenseKeySecret;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "received_item_id")
    private ReceivedItem receivedItem;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private SoftwareLicenseStatus status = SoftwareLicenseStatus.ACTIVE;

    @Column(name = "notes")
    private String notes;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected SoftwareLicense() {
    }

    public static SoftwareLicense create(
            String licenseCode,
            SoftwareProduct softwareProduct,
            String licenseName,
            String vendor,
            SoftwareLicenseType licenseType,
            LicensingModel licensingModel,
            Integer purchasedQuantity,
            LocalDate purchaseDate,
            LocalDate expirationDate,
            BigDecimal purchaseCost,
            String contractReference,
            String rawLicenseKey,
            ReceivedItem receivedItem,
            String notes) {
        SoftwareLicense license = new SoftwareLicense();
        license.licenseCode = normalizeCode(licenseCode);
        license.softwareProduct = Objects.requireNonNull(softwareProduct, "softwareProduct");
        license.licenseName = Objects.requireNonNull(licenseName, "licenseName").trim();
        license.vendor = trimToNull(vendor);
        license.licenseType = Objects.requireNonNull(licenseType, "licenseType");
        license.licensingModel = Objects.requireNonNull(licensingModel, "licensingModel");
        license.purchasedQuantity = Objects.requireNonNull(purchasedQuantity, "purchasedQuantity");
        license.allocatedQuantity = 0;
        license.purchaseDate = purchaseDate;
        license.expirationDate = licenseType == SoftwareLicenseType.PERPETUAL ? null : expirationDate;
        license.purchaseCost = purchaseCost;
        license.contractReference = trimToNull(contractReference);
        license.setLicenseKey(rawLicenseKey);
        license.receivedItem = receivedItem;
        license.notes = trimToNull(notes);
        license.status = computeLifecycleStatus(license.expirationDate, SoftwareLicenseStatus.ACTIVE);
        return license;
    }

    public void updateDetails(
            String licenseName,
            String vendor,
            SoftwareLicenseType licenseType,
            LicensingModel licensingModel,
            Integer purchasedQuantity,
            LocalDate purchaseDate,
            LocalDate expirationDate,
            BigDecimal purchaseCost,
            String contractReference,
            String rawLicenseKey,
            SoftwareLicenseStatus requestedStatus,
            String notes) {
        if (licenseName != null && !licenseName.isBlank()) {
            this.licenseName = licenseName.trim();
        }
        if (vendor != null) {
            this.vendor = trimToNull(vendor);
        }
        if (licenseType != null) {
            this.licenseType = licenseType;
        }
        if (licensingModel != null) {
            this.licensingModel = licensingModel;
        }
        if (purchasedQuantity != null) {
            this.purchasedQuantity = purchasedQuantity;
        }
        if (purchaseDate != null) {
            this.purchaseDate = purchaseDate;
        }
        if (expirationDate != null || this.licenseType == SoftwareLicenseType.PERPETUAL) {
            this.expirationDate = expirationDate;
        }
        if (purchaseCost != null) {
            this.purchaseCost = purchaseCost;
        }
        if (contractReference != null) {
            this.contractReference = trimToNull(contractReference);
        }
        if (rawLicenseKey != null && !rawLicenseKey.isBlank()) {
            setLicenseKey(rawLicenseKey);
        }
        if (notes != null) {
            this.notes = trimToNull(notes);
        }
        SoftwareLicenseStatus base = requestedStatus != null ? requestedStatus : this.status;
        this.status = computeLifecycleStatus(this.expirationDate, base);
    }

    public void applyRenewal(
            Integer renewedQuantity,
            LocalDate newExpirationDate,
            BigDecimal renewalCost,
            String contractReference) {
        if (renewedQuantity != null) {
            this.purchasedQuantity = renewedQuantity;
        }
        if (newExpirationDate != null) {
            this.expirationDate = newExpirationDate;
        }
        if (renewalCost != null) {
            this.purchaseCost = renewalCost;
        }
        if (contractReference != null && !contractReference.isBlank()) {
            this.contractReference = contractReference.trim();
        }
        this.status = computeLifecycleStatus(this.expirationDate, SoftwareLicenseStatus.ACTIVE);
    }

    public void incrementAllocated() {
        this.allocatedQuantity = this.allocatedQuantity + 1;
    }

    public void decrementAllocated() {
        this.allocatedQuantity = Math.max(0, this.allocatedQuantity - 1);
    }

    public void incrementReserved() {
        this.reservedQuantity = this.reservedQuantity + 1;
    }

    public void decrementReserved() {
        this.reservedQuantity = Math.max(0, this.reservedQuantity - 1);
    }

    public void convertReservedToAllocated() {
        this.reservedQuantity = Math.max(0, this.reservedQuantity - 1);
        this.allocatedQuantity = this.allocatedQuantity + 1;
    }

    public int getReservedQuantity() {
        return reservedQuantity != null ? reservedQuantity : 0;
    }

    public int getAvailableQuantity() {
        return Math.max(0, purchasedQuantity - allocatedQuantity - getReservedQuantity());
    }

    public SoftwareLicenseStatus getEffectiveStatus() {
        return computeLifecycleStatus(this.expirationDate, this.status);
    }

    public static SoftwareLicenseStatus computeLifecycleStatus(
            LocalDate expirationDate,
            SoftwareLicenseStatus currentStatus) {
        if (currentStatus == SoftwareLicenseStatus.SUSPENDED || currentStatus == SoftwareLicenseStatus.RETIRED) {
            return currentStatus;
        }
        if (expirationDate == null) {
            return SoftwareLicenseStatus.ACTIVE;
        }
        LocalDate today = LocalDate.now();
        if (expirationDate.isBefore(today)) {
            return SoftwareLicenseStatus.EXPIRED;
        }
        if (!expirationDate.isAfter(today.plusDays(30))) {
            return SoftwareLicenseStatus.EXPIRING_SOON;
        }
        return SoftwareLicenseStatus.ACTIVE;
    }

    private void setLicenseKey(String rawLicenseKey) {
        String clean = trimToNull(rawLicenseKey);
        if (clean == null) {
            this.licenseKeyMasked = null;
            this.licenseKeySecret = null;
            return;
        }
        this.licenseKeySecret = clean;
        this.licenseKeyMasked = maskKey(clean);
    }

    public static String maskKey(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String trimmed = raw.trim();
        if (trimmed.length() <= 4) {
            return "****";
        }
        return "****-****-" + trimmed.substring(trimmed.length() - 4);
    }

    public static String normalizeCode(String code) {
        return Objects.requireNonNull(code, "licenseCode").trim().toUpperCase(Locale.ROOT);
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public Long getId() {
        return id;
    }

    public String getLicenseCode() {
        return licenseCode;
    }

    public SoftwareProduct getSoftwareProduct() {
        return softwareProduct;
    }

    public String getLicenseName() {
        return licenseName;
    }

    public String getVendor() {
        return vendor;
    }

    public SoftwareLicenseType getLicenseType() {
        return licenseType;
    }

    public LicensingModel getLicensingModel() {
        return licensingModel;
    }

    public Integer getPurchasedQuantity() {
        return purchasedQuantity;
    }

    public Integer getAllocatedQuantity() {
        return allocatedQuantity;
    }

    public LocalDate getPurchaseDate() {
        return purchaseDate;
    }

    public LocalDate getExpirationDate() {
        return expirationDate;
    }

    public BigDecimal getPurchaseCost() {
        return purchaseCost;
    }

    public String getContractReference() {
        return contractReference;
    }

    public String getLicenseKeyMasked() {
        return licenseKeyMasked;
    }

    public ReceivedItem getReceivedItem() {
        return receivedItem;
    }

    public SoftwareLicenseStatus getStatus() {
        return status;
    }

    public String getNotes() {
        return notes;
    }

    public long getVersion() {
        return version;
    }
}

