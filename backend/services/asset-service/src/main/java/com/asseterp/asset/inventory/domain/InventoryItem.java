package com.asseterp.asset.inventory.domain;

import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.location.domain.Location;
import com.asseterp.common.error.BusinessRuleException;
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
import java.util.Locale;
import java.util.Objects;
import org.springframework.http.HttpStatus;

@Entity
@Table(name = "inventory_items")
public class InventoryItem extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "sku", nullable = false, unique = true, length = 60, updatable = false)
    private String sku;

    @Column(name = "name", nullable = false, length = 180)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "item_type", nullable = false, length = 25)
    private InventoryItemType itemType;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private AssetCategory category;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "location_id")
    private Location location;

    @Column(name = "description")
    private String description;

    @Column(name = "unit_of_measure", nullable = false, length = 40)
    private String unitOfMeasure = "UNIT";

    @Column(name = "available_quantity", nullable = false)
    private int availableQuantity;

    @Column(name = "reserved_quantity", nullable = false)
    private int reservedQuantity;

    @Column(name = "damaged_quantity", nullable = false)
    private int damagedQuantity;

    @Column(name = "minimum_quantity", nullable = false)
    private int minimumQuantity;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    protected InventoryItem() {
    }

    public static InventoryItem create(
            String sku,
            String name,
            InventoryItemType itemType,
            AssetCategory category,
            Location location,
            String description,
            String unitOfMeasure,
            int initialQuantity,
            int minimumQuantity) {
        if (initialQuantity < 0 || minimumQuantity < 0) {
            throw new BusinessRuleException("INVALID_QUANTITY", HttpStatus.BAD_REQUEST,
                    "Quantities and minimum threshold cannot be negative.");
        }
        InventoryItem item = new InventoryItem();
        item.sku = Objects.requireNonNull(sku, "sku").trim().toUpperCase(Locale.ROOT);
        item.name = Objects.requireNonNull(name, "name").trim();
        item.itemType = Objects.requireNonNull(itemType, "itemType");
        item.category = category;
        item.location = location;
        item.description = (description == null || description.isBlank()) ? null : description.trim();
        item.unitOfMeasure = (unitOfMeasure == null || unitOfMeasure.isBlank()) ? "UNIT" : unitOfMeasure.trim().toUpperCase(Locale.ROOT);
        item.availableQuantity = initialQuantity;
        item.reservedQuantity = 0;
        item.damagedQuantity = 0;
        item.minimumQuantity = minimumQuantity;
        item.active = true;
        return item;
    }

    public void updateDetails(
            String name,
            AssetCategory category,
            Location location,
            String description,
            String unitOfMeasure,
            Integer minimumQuantity,
            Boolean active) {
        if (name != null && !name.isBlank()) {
            this.name = name.trim();
        }
        if (category != null) {
            this.category = category;
        }
        if (location != null) {
            this.location = location;
        }
        if (description != null) {
            this.description = description.isBlank() ? null : description.trim();
        }
        if (unitOfMeasure != null && !unitOfMeasure.isBlank()) {
            this.unitOfMeasure = unitOfMeasure.trim().toUpperCase(Locale.ROOT);
        }
        if (minimumQuantity != null) {
            if (minimumQuantity < 0) {
                throw new BusinessRuleException("INVALID_MINIMUM_QUANTITY", HttpStatus.BAD_REQUEST,
                        "Minimum quantity threshold cannot be negative.");
            }
            this.minimumQuantity = minimumQuantity;
        }
        if (active != null) {
            this.active = active;
        }
    }

    public int applyTransaction(InventoryTransactionType type, int quantity) {
        if (quantity <= 0) {
            throw new BusinessRuleException("INVALID_QUANTITY", HttpStatus.BAD_REQUEST,
                    "Transaction quantity must be positive.");
        }
        int delta;
        switch (type) {
            case RECEIVE, RETURN -> {
                this.availableQuantity += quantity;
                delta = quantity;
            }
            case ISSUE -> {
                if (this.availableQuantity < quantity) {
                    throw new BusinessRuleException("INSUFFICIENT_STOCK", HttpStatus.CONFLICT,
                            "Insufficient available stock for " + this.sku + " (available: " + this.availableQuantity + ").");
                }
                this.availableQuantity -= quantity;
                delta = -quantity;
            }
            case DAMAGED -> {
                if (this.availableQuantity < quantity) {
                    throw new BusinessRuleException("INSUFFICIENT_STOCK", HttpStatus.CONFLICT,
                            "Cannot mark more damaged units than available for " + this.sku + ".");
                }
                this.availableQuantity -= quantity;
                this.damagedQuantity += quantity;
                delta = -quantity;
            }
            case RESERVE -> {
                if (this.availableQuantity < quantity) {
                    throw new BusinessRuleException("INSUFFICIENT_STOCK", HttpStatus.CONFLICT,
                            "Insufficient available stock to reserve for " + this.sku + ".");
                }
                this.availableQuantity -= quantity;
                this.reservedQuantity += quantity;
                delta = -quantity;
            }
            case RELEASE -> {
                if (this.reservedQuantity < quantity) {
                    throw new BusinessRuleException("INVALID_RELEASE_QUANTITY", HttpStatus.CONFLICT,
                            "Cannot release more reserved units than currently reserved (" + this.reservedQuantity + ").");
                }
                this.reservedQuantity -= quantity;
                this.availableQuantity += quantity;
                delta = quantity;
            }
            case ADJUST -> {
                this.availableQuantity = quantity;
                delta = quantity;
            }
            default -> throw new IllegalArgumentException("Unsupported transaction type: " + type);
        }
        return delta;
    }

    public boolean isLowStock() {
        return this.availableQuantity <= this.minimumQuantity && this.minimumQuantity > 0;
    }

    public Long getId() { return id; }
    public String getSku() { return sku; }
    public String getName() { return name; }
    public InventoryItemType getItemType() { return itemType; }
    public AssetCategory getCategory() { return category; }
    public Location getLocation() { return location; }
    public String getDescription() { return description; }
    public String getUnitOfMeasure() { return unitOfMeasure; }
    public int getAvailableQuantity() { return availableQuantity; }
    public int getReservedQuantity() { return reservedQuantity; }
    public int getDamagedQuantity() { return damagedQuantity; }
    public int getMinimumQuantity() { return minimumQuantity; }
    public boolean isActive() { return active; }
}

