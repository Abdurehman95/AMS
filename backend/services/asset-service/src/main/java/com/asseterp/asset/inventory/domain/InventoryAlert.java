package com.asseterp.asset.inventory.domain;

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
import java.time.Instant;

@Entity
@Table(name = "inventory_alerts")
public class InventoryAlert {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "inventory_item_id", nullable = false)
    private InventoryItem inventoryItem;

    @Enumerated(EnumType.STRING)
    @Column(name = "alert_status", nullable = false, length = 20)
    private InventoryAlertStatus alertStatus;

    @Column(name = "available_quantity", nullable = false)
    private int availableQuantity;

    @Column(name = "minimum_quantity", nullable = false)
    private int minimumQuantity;

    @Column(name = "message", nullable = false)
    private String message;

    @Column(name = "triggered_at", nullable = false)
    private Instant triggeredAt;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    @Column(name = "resolved_by_subject_id", length = 100)
    private String resolvedBySubjectId;

    protected InventoryAlert() {
    }

    public static InventoryAlert open(InventoryItem item) {
        InventoryAlert alert = new InventoryAlert();
        alert.inventoryItem = item;
        alert.alertStatus = InventoryAlertStatus.OPEN;
        alert.refreshSnapshot(item);
        alert.triggeredAt = Instant.now();
        return alert;
    }

    public void refreshSnapshot(InventoryItem item) {
        this.availableQuantity = item.getAvailableQuantity();
        this.minimumQuantity = item.getMinimumQuantity();
        this.message = item.getName() + " (" + item.getSku() + ") available quantity ("
                + item.getAvailableQuantity() + ") is at or below minimum threshold ("
                + item.getMinimumQuantity() + ").";
    }

    public void resolve(String actorSubjectId) {
        this.alertStatus = InventoryAlertStatus.RESOLVED;
        this.resolvedAt = Instant.now();
        this.resolvedBySubjectId = actorSubjectId;
    }

    public Long getId() { return id; }
    public InventoryItem getInventoryItem() { return inventoryItem; }
    public InventoryAlertStatus getAlertStatus() { return alertStatus; }
    public int getAvailableQuantity() { return availableQuantity; }
    public int getMinimumQuantity() { return minimumQuantity; }
    public String getMessage() { return message; }
    public Instant getTriggeredAt() { return triggeredAt; }
    public Instant getResolvedAt() { return resolvedAt; }
    public String getResolvedBySubjectId() { return resolvedBySubjectId; }
}

