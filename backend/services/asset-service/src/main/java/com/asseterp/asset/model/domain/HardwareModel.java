package com.asseterp.asset.model.domain;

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
@Table(name = "hardware_models")
public class HardwareModel extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "model_code", nullable = false, unique = true, length = 50)
    private String modelCode;

    @Column(name = "model_name", nullable = false, length = 180)
    private String modelName;

    @Column(name = "manufacturer", nullable = false, length = 120)
    private String manufacturer;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private AssetCategory category;

    @Column(name = "product_number", length = 100)
    private String productNumber;

    @Column(name = "default_processor", length = 150)
    private String defaultProcessor;

    @Column(name = "default_ram_spec", length = 80)
    private String defaultRamSpec;

    @Column(name = "default_storage_spec", length = 120)
    private String defaultStorageSpec;

    @Column(name = "default_operating_system", length = 120)
    private String defaultOperatingSystem;

    @Column(name = "default_warranty_months")
    private Integer defaultWarrantyMonths;

    @Column(name = "description")
    private String description;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    protected HardwareModel() {
    }

    public static HardwareModel create(
            String modelCode,
            String modelName,
            String manufacturer,
            AssetCategory category,
            String productNumber,
            String defaultProcessor,
            String defaultRamSpec,
            String defaultStorageSpec,
            String defaultOperatingSystem,
            Integer defaultWarrantyMonths,
            String description) {
        HardwareModel m = new HardwareModel();
        m.modelCode = Objects.requireNonNull(modelCode, "modelCode").trim().toUpperCase(Locale.ROOT);
        m.modelName = Objects.requireNonNull(modelName, "modelName").trim();
        m.manufacturer = Objects.requireNonNull(manufacturer, "manufacturer").trim();
        m.category = Objects.requireNonNull(category, "category");
        m.productNumber = trimToNull(productNumber);
        m.defaultProcessor = trimToNull(defaultProcessor);
        m.defaultRamSpec = trimToNull(defaultRamSpec);
        m.defaultStorageSpec = trimToNull(defaultStorageSpec);
        m.defaultOperatingSystem = trimToNull(defaultOperatingSystem);
        m.defaultWarrantyMonths = defaultWarrantyMonths;
        m.description = trimToNull(description);
        m.active = true;
        return m;
    }

    public void update(
            String modelName,
            String manufacturer,
            AssetCategory category,
            String productNumber,
            String defaultProcessor,
            String defaultRamSpec,
            String defaultStorageSpec,
            String defaultOperatingSystem,
            Integer defaultWarrantyMonths,
            String description) {
        if (modelName != null && !modelName.isBlank()) {
            this.modelName = modelName.trim();
        }
        if (manufacturer != null && !manufacturer.isBlank()) {
            this.manufacturer = manufacturer.trim();
        }
        if (category != null) {
            this.category = category;
        }
        if (productNumber != null) {
            this.productNumber = trimToNull(productNumber);
        }
        if (defaultProcessor != null) {
            this.defaultProcessor = trimToNull(defaultProcessor);
        }
        if (defaultRamSpec != null) {
            this.defaultRamSpec = trimToNull(defaultRamSpec);
        }
        if (defaultStorageSpec != null) {
            this.defaultStorageSpec = trimToNull(defaultStorageSpec);
        }
        if (defaultOperatingSystem != null) {
            this.defaultOperatingSystem = trimToNull(defaultOperatingSystem);
        }
        if (defaultWarrantyMonths != null) {
            this.defaultWarrantyMonths = defaultWarrantyMonths;
        }
        if (description != null) {
            this.description = trimToNull(description);
        }
    }

    public void activate() { this.active = true; }
    public void deactivate() { this.active = false; }

    private static String trimToNull(String value) {
        if (value == null) return null;
        String t = value.trim();
        return t.isEmpty() ? null : t;
    }

    public Long getId() { return id; }
    public String getModelCode() { return modelCode; }
    public String getModelName() { return modelName; }
    public String getManufacturer() { return manufacturer; }
    public AssetCategory getCategory() { return category; }
    public String getProductNumber() { return productNumber; }
    public String getDefaultProcessor() { return defaultProcessor; }
    public String getDefaultRamSpec() { return defaultRamSpec; }
    public String getDefaultStorageSpec() { return defaultStorageSpec; }
    public String getDefaultOperatingSystem() { return defaultOperatingSystem; }
    public Integer getDefaultWarrantyMonths() { return defaultWarrantyMonths; }
    public String getDescription() { return description; }
    public boolean isActive() { return active; }
}

