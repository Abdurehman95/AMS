package com.asseterp.asset.software.domain;

import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.common.persistence.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.util.Locale;
import java.util.Objects;

@Entity
@Table(name = "software_products")
public class SoftwareProduct extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "product_code", nullable = false, unique = true, length = 40)
    private String productCode;

    @Column(name = "name", nullable = false, length = 180)
    private String name;

    @Column(name = "publisher", nullable = false, length = 150)
    private String publisher;

    @Column(name = "version_family", length = 80)
    private String versionFamily;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private AssetCategory category;

    @Column(name = "license_required", nullable = false)
    private boolean licenseRequired = true;

    @Column(name = "description")
    private String description;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected SoftwareProduct() {
    }

    public static SoftwareProduct create(
            String productCode,
            String name,
            String publisher,
            String versionFamily,
            AssetCategory category,
            boolean licenseRequired,
            String description) {
        SoftwareProduct product = new SoftwareProduct();
        product.productCode = normalizeCode(productCode);
        product.name = Objects.requireNonNull(name, "name").trim();
        product.publisher = Objects.requireNonNull(publisher, "publisher").trim();
        product.versionFamily = trimToNull(versionFamily);
        product.category = category;
        product.licenseRequired = licenseRequired;
        product.description = trimToNull(description);
        product.active = true;
        return product;
    }

    public void update(
            String name,
            String publisher,
            String versionFamily,
            AssetCategory category,
            Boolean licenseRequired,
            String description,
            Boolean active) {
        if (name != null && !name.isBlank()) {
            this.name = name.trim();
        }
        if (publisher != null && !publisher.isBlank()) {
            this.publisher = publisher.trim();
        }
        if (versionFamily != null) {
            this.versionFamily = trimToNull(versionFamily);
        }
        if (category != null) {
            this.category = category;
        }
        if (licenseRequired != null) {
            this.licenseRequired = licenseRequired;
        }
        if (description != null) {
            this.description = trimToNull(description);
        }
        if (active != null) {
            this.active = active;
        }
    }

    public static String normalizeCode(String code) {
        return Objects.requireNonNull(code, "productCode").trim().toUpperCase(Locale.ROOT);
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

    public String getProductCode() {
        return productCode;
    }

    public String getName() {
        return name;
    }

    public String getPublisher() {
        return publisher;
    }

    public String getVersionFamily() {
        return versionFamily;
    }

    public AssetCategory getCategory() {
        return category;
    }

    public boolean isLicenseRequired() {
        return licenseRequired;
    }

    public String getDescription() {
        return description;
    }

    public boolean isActive() {
        return active;
    }

    public long getVersion() {
        return version;
    }
}

