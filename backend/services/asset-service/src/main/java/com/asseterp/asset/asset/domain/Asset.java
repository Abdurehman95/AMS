package com.asseterp.asset.asset.domain;

import com.asseterp.asset.category.domain.AssetCategory;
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

    @Column(name = "asset_tag", nullable = false, unique = true, length = 60)
    private String assetTag;

    @Column(name = "name", nullable = false, length = 180)
    private String name;

    @Column(name = "description")
    private String description;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private AssetCategory category;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "received_item_id", unique = true)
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
        Asset asset = new Asset();
        asset.assetTag = normalizeTag(assetTag);
        asset.name = Objects.requireNonNull(name, "name").trim();
        asset.description = description != null ? description.trim() : null;
        asset.category = Objects.requireNonNull(category, "category");
        asset.receivedItem = receivedItem;
        asset.serialNumber = serialNumber != null ? serialNumber.trim() : null;
        asset.model = model != null ? model.trim() : null;
        asset.manufacturer = manufacturer != null ? manufacturer.trim() : null;
        asset.acquisitionDate = acquisitionDate;
        asset.acquisitionCost = acquisitionCost;
        asset.currencyCode = currencyCode != null ? currencyCode.trim().toUpperCase(Locale.ROOT) : null;
        asset.status = AssetStatus.AVAILABLE;
        asset.currentCondition = initialCondition != null ? initialCondition : AssetCondition.GOOD;
        asset.location = location != null ? location.trim() : null;
        asset.notes = notes != null ? notes.trim() : null;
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

    public long getVersion() {
        return version;
    }
}

