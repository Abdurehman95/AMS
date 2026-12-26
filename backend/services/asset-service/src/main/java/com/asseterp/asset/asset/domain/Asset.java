package com.asseterp.asset.asset.domain;

import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.location.domain.Location;
import com.asseterp.asset.model.domain.HardwareModel;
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
@Table(name = "assets")
public class Asset extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "asset_tag", nullable = false, unique = true, length = 60, updatable = false)
    private String assetTag;

    @Column(name = "name", nullable = false, length = 180)
    private String name;

    @Column(name = "description")
    private String description;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private AssetCategory category;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "received_item_id")
    private ReceivedItem receivedItem;

    @Column(name = "serial_number", length = 120)
    private String serialNumber;

    @Column(name = "model", length = 100)
    private String model;

    @Column(name = "manufacturer", length = 100)
    private String manufacturer;

    @Column(name = "acquisition_date")
    private LocalDate acquisitionDate;

    @Column(name = "acquisition_cost", precision = 19, scale = 2)
    private BigDecimal acquisitionCost;

    @Column(name = "currency_code", length = 3)
    private String currencyCode;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private AssetStatus status = AssetStatus.REGISTERED;

    @Enumerated(EnumType.STRING)
    @Column(name = "current_condition", nullable = false, length = 20)
    private AssetCondition currentCondition = AssetCondition.GOOD;

    @Column(name = "location", length = 180)
    private String location;

    @Column(name = "notes")
    private String notes;

    @Column(name = "warranty_start_date")
    private LocalDate warrantyStartDate;

    @Column(name = "warranty_expiry_date")
    private LocalDate warrantyExpiryDate;

    @Column(name = "other_specs")
    private String otherSpecs;

    @Column(name = "processor", length = 150)
    private String processor;

    @Column(name = "ram_spec", length = 80)
    private String ramSpec;

    @Column(name = "storage_spec", length = 120)
    private String storageSpec;

    @Column(name = "operating_system", length = 120)
    private String operatingSystem;

    @Column(name = "ip_address", length = 60)
    private String ipAddress;

    @Column(name = "mac_address", length = 60)
    private String macAddress;

    @Column(name = "hostname", length = 120)
    private String hostname;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "hardware_model_id")
    private HardwareModel hardwareModel;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "location_id")
    private Location locationEntity;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected Asset() {
    }

    public static Asset register(
            String assetTag,
            String name,
            String description,
            AssetCategory category,
            ReceivedItem receivedItem,
            String serialNumber,
            String model,
            String manufacturer,
            LocalDate acquisitionDate,
            BigDecimal acquisitionCost,
            String currencyCode,
            AssetCondition initialCondition,
            String location,
            String notes) {
        return register(
                assetTag, name, description, category, receivedItem,
                serialNumber, model, manufacturer, acquisitionDate, acquisitionCost,
                currencyCode, initialCondition, location, notes,
                null, null, null, null, null, null, null, null);
    }

    public static Asset register(
            String assetTag,
            String name,
            String description,
            AssetCategory category,
            ReceivedItem receivedItem,
            String serialNumber,
            String model,
            String manufacturer,
            LocalDate acquisitionDate,
            BigDecimal acquisitionCost,
            String currencyCode,
            AssetCondition initialCondition,
            String location,
            String notes,
            LocalDate warrantyExpiryDate,
            String processor,
            String ramSpec,
            String storageSpec,
            String operatingSystem,
            String ipAddress,
            String macAddress,
            String hostname) {
        Asset asset = new Asset();
        asset.assetTag = normalizeTag(assetTag);
        asset.name = Objects.requireNonNull(name, "name").trim();
        asset.description = trimToNull(description);
        asset.category = Objects.requireNonNull(category, "category");
        asset.receivedItem = receivedItem;
        asset.serialNumber = trimToNull(serialNumber);
        asset.model = trimToNull(model);
        asset.manufacturer = trimToNull(manufacturer);
        asset.acquisitionDate = acquisitionDate;
        asset.acquisitionCost = acquisitionCost;
        asset.currencyCode = currencyCode != null && !currencyCode.isBlank()
                ? currencyCode.trim().toUpperCase(Locale.ROOT)
                : null;
        asset.status = AssetStatus.AVAILABLE;
        asset.currentCondition = initialCondition != null ? initialCondition : AssetCondition.GOOD;
        asset.location = trimToNull(location);
        asset.notes = trimToNull(notes);
        asset.warrantyExpiryDate = warrantyExpiryDate;
        asset.processor = trimToNull(processor);
        asset.ramSpec = trimToNull(ramSpec);
        asset.storageSpec = trimToNull(storageSpec);
        asset.operatingSystem = trimToNull(operatingSystem);
        asset.ipAddress = trimToNull(ipAddress);
        asset.macAddress = trimToNull(macAddress);
        asset.hostname = trimToNull(hostname);
        return asset;
    }

    public void updateMetadata(String name, String description, String location, String notes) {
        if (name != null && !name.isBlank()) {
            this.name = name.trim();
        }
        if (description != null) {
            this.description = description.trim();
        }
        if (location != null) {
            this.location = location.trim();
        }
        if (notes != null) {
            this.notes = notes.trim();
        }
    }

    public void updateHardwareSpecs(
            String serialNumber,
            String model,
            String manufacturer,
            LocalDate warrantyExpiryDate,
            String processor,
            String ramSpec,
            String storageSpec,
            String operatingSystem,
            String ipAddress,
            String macAddress,
            String hostname) {
        if (serialNumber != null) {
            this.serialNumber = trimToNull(serialNumber);
        }
        if (model != null) {
            this.model = trimToNull(model);
        }
        if (manufacturer != null) {
            this.manufacturer = trimToNull(manufacturer);
        }
        if (warrantyExpiryDate != null) {
            this.warrantyExpiryDate = warrantyExpiryDate;
        }
        if (processor != null) {
            this.processor = trimToNull(processor);
        }
        if (ramSpec != null) {
            this.ramSpec = trimToNull(ramSpec);
        }
        if (storageSpec != null) {
            this.storageSpec = trimToNull(storageSpec);
        }
        if (operatingSystem != null) {
            this.operatingSystem = trimToNull(operatingSystem);
        }
        if (ipAddress != null) {
            this.ipAddress = trimToNull(ipAddress);
        }
        if (macAddress != null) {
            this.macAddress = trimToNull(macAddress);
        }
        if (hostname != null) {
            this.hostname = trimToNull(hostname);
        }
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public void updateLocation(String location) {
        this.location = location != null ? location.trim() : null;
    }

    public void transitionStatus(AssetStatus targetStatus) {
        this.status = Objects.requireNonNull(targetStatus, "targetStatus");
    }

    public void changeCondition(AssetCondition nextCondition) {
        this.currentCondition = Objects.requireNonNull(nextCondition, "nextCondition");
    }

    public static String normalizeTag(String tag) {
        return Objects.requireNonNull(tag, "assetTag").trim().toUpperCase(Locale.ROOT);
    }

    public Long getId() {
        return id;
    }

    public String getAssetTag() {
        return assetTag;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public AssetCategory getCategory() {
        return category;
    }

    public ReceivedItem getReceivedItem() {
        return receivedItem;
    }

    public String getSerialNumber() {
        return serialNumber;
    }

    public String getModel() {
        return model;
    }

    public String getManufacturer() {
        return manufacturer;
    }

    public LocalDate getAcquisitionDate() {
        return acquisitionDate;
    }

    public BigDecimal getAcquisitionCost() {
        return acquisitionCost;
    }

    public String getCurrencyCode() {
        return currencyCode;
    }

    public AssetStatus getStatus() {
        return status;
    }

    public AssetCondition getCurrentCondition() {
        return currentCondition;
    }

    public String getLocation() {
        return location;
    }

    public String getNotes() {
        return notes;
    }

    public LocalDate getWarrantyExpiryDate() {
        return warrantyExpiryDate;
    }

    public String getProcessor() {
        return processor;
    }

    public String getRamSpec() {
        return ramSpec;
    }

    public String getStorageSpec() {
        return storageSpec;
    }

    public String getOperatingSystem() {
        return operatingSystem;
    }

    public String getIpAddress() {
        return ipAddress;
    }

    public String getMacAddress() {
        return macAddress;
    }

    public String getHostname() {
        return hostname;
    }

    public HardwareModel getHardwareModel() {
        return hardwareModel;
    }

    public Location getLocationEntity() {
        return locationEntity;
    }

    public void setHardwareModel(HardwareModel hardwareModel) {
        this.hardwareModel = hardwareModel;
    }

    public void setDeviceExtendedSpecs(LocalDate warrantyStartDate, String otherSpecs) {
        this.warrantyStartDate = warrantyStartDate;
        this.otherSpecs = (otherSpecs == null || otherSpecs.isBlank()) ? null : otherSpecs.trim();
    }

    public LocalDate getWarrantyStartDate() {
        return warrantyStartDate;
    }

    public String getOtherSpecs() {
        return otherSpecs;
    }

    public void applyStructuredLocation(Location location) {
        this.locationEntity = location;
        if (location != null) {
            this.location = location.getName();
        }
    }

    public long getVersion() {
        return version;
    }
}

