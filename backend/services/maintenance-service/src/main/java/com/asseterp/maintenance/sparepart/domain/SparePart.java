package com.asseterp.maintenance.sparepart.domain;

import com.asseterp.common.persistence.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.util.Locale;
import java.util.Objects;

@Entity
@Table(name = "spare_parts")
public class SparePart extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "part_code", nullable = false, unique = true, length = 50)
    private String partCode;

    @Column(name = "part_name", nullable = false, length = 150)
    private String partName;

    @Column(name = "description")
    private String description;

    @Column(name = "unit_of_measure", nullable = false, length = 30)
    private String unitOfMeasure;

    @Column(name = "available_quantity", nullable = false, precision = 15, scale = 3)
    private BigDecimal availableQuantity;

    @Column(name = "minimum_quantity", precision = 15, scale = 3)
    private BigDecimal minimumQuantity;

    @Column(name = "unit_cost", precision = 19, scale = 2)
    private BigDecimal unitCost;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private SparePartStatus status = SparePartStatus.ACTIVE;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected SparePart() {
    }

    public static SparePart create(
            String partCode,
            String partName,
            String description,
            String unitOfMeasure,
            BigDecimal availableQuantity,
            BigDecimal minimumQuantity,
            BigDecimal unitCost) {
        SparePart part = new SparePart();
        part.partCode = Objects.requireNonNull(partCode, "partCode").trim().toUpperCase(Locale.ROOT);
        part.partName = Objects.requireNonNull(partName, "partName").trim();
        part.description = description != null ? description.trim() : null;
        part.unitOfMeasure = Objects.requireNonNull(unitOfMeasure, "unitOfMeasure").trim();
        part.availableQuantity = availableQuantity != null ? availableQuantity : BigDecimal.ZERO;
        part.minimumQuantity = minimumQuantity;
        part.unitCost = unitCost;
        part.status = SparePartStatus.ACTIVE;
        return part;
    }

    public void consume(BigDecimal quantity) {
        Objects.requireNonNull(quantity, "quantity");
        if (this.availableQuantity.compareTo(quantity) < 0) {
            throw new IllegalStateException("Insufficient spare part stock for " + this.partCode);
        }
        this.availableQuantity = this.availableQuantity.subtract(quantity);
    }

    public void restock(BigDecimal quantity) {
        Objects.requireNonNull(quantity, "quantity");
        if (quantity.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Restock quantity must be positive.");
        }
        this.availableQuantity = this.availableQuantity.add(quantity);
    }

    public void updateMinimumQuantity(BigDecimal minimumQuantity) {
        if (minimumQuantity != null && minimumQuantity.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Minimum quantity cannot be negative.");
        }
        this.minimumQuantity = minimumQuantity;
    }

    public Long getId() {
        return id;
    }

    public String getPartCode() {
        return partCode;
    }

    public String getPartName() {
        return partName;
    }

    public String getDescription() {
        return description;
    }

    public String getUnitOfMeasure() {
        return unitOfMeasure;
    }

    public BigDecimal getAvailableQuantity() {
        return availableQuantity;
    }

    public BigDecimal getMinimumQuantity() {
        return minimumQuantity;
    }

    public BigDecimal getUnitCost() {
        return unitCost;
    }

    public SparePartStatus getStatus() {
        return status;
    }

    public long getVersion() {
        return version;
    }
}

