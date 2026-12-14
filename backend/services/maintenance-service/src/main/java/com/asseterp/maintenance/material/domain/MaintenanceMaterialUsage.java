package com.asseterp.maintenance.material.domain;

import com.asseterp.maintenance.request.domain.MaintenanceRequest;
import com.asseterp.maintenance.sparepart.domain.SparePart;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "maintenance_material_usage")
public class MaintenanceMaterialUsage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "maintenance_request_id", nullable = false)
    private MaintenanceRequest maintenanceRequest;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "spare_part_id", nullable = false)
    private SparePart sparePart;

    @Column(name = "quantity_used", nullable = false, precision = 15, scale = 3)
    private BigDecimal quantityUsed;

    @Column(name = "unit_cost_at_usage", precision = 19, scale = 2)
    private BigDecimal unitCostAtUsage;

    @Column(name = "recorded_by_subject_id", nullable = false, length = 100)
    private String recordedBySubjectId;

    @Column(name = "used_at", nullable = false)
    private Instant usedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected MaintenanceMaterialUsage() {
    }

    public static MaintenanceMaterialUsage record(
            MaintenanceRequest request,
            SparePart sparePart,
            BigDecimal quantityUsed,
            BigDecimal unitCostAtUsage,
            String recordedBySubjectId) {
        MaintenanceMaterialUsage usage = new MaintenanceMaterialUsage();
        usage.maintenanceRequest = Objects.requireNonNull(request, "request");
        usage.sparePart = Objects.requireNonNull(sparePart, "sparePart");
        usage.quantityUsed = Objects.requireNonNull(quantityUsed, "quantityUsed");
        usage.unitCostAtUsage = unitCostAtUsage;
        usage.recordedBySubjectId = Objects.requireNonNull(recordedBySubjectId, "recordedBySubjectId");
        Instant now = Instant.now();
        usage.usedAt = now;
        usage.createdAt = now;
        return usage;
    }

    public Long getId() {
        return id;
    }

    public MaintenanceRequest getMaintenanceRequest() {
        return maintenanceRequest;
    }

    public SparePart getSparePart() {
        return sparePart;
    }

    public BigDecimal getQuantityUsed() {
        return quantityUsed;
    }

    public BigDecimal getUnitCostAtUsage() {
        return unitCostAtUsage;
    }

    public String getRecordedBySubjectId() {
        return recordedBySubjectId;
    }

    public Instant getUsedAt() {
        return usedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

