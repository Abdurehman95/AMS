package com.asseterp.asset.assetreturn.domain;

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
import java.util.Objects;

@Entity
@Table(name = "asset_return_accessories")
public class AssetReturnAccessory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_return_id", nullable = false)
    private AssetReturnRequest assetReturn;

    @Column(name = "inventory_item_id")
    private Long inventoryItemId;

    @Column(name = "accessory_sku", length = 80)
    private String accessorySku;

    @Column(name = "accessory_name", nullable = false, length = 200)
    private String accessoryName;

    @Column(name = "expected_quantity", nullable = false)
    private int expectedQuantity;

    @Column(name = "returned_quantity", nullable = false)
    private int returnedQuantity;

    @Enumerated(EnumType.STRING)
    @Column(name = "return_condition", nullable = false, length = 30)
    private AccessoryReturnCondition returnCondition;

    @Column(name = "comments")
    private String comments;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected AssetReturnAccessory() {
    }

    public static AssetReturnAccessory create(
            AssetReturnRequest assetReturn,
            Long inventoryItemId,
            String accessorySku,
            String accessoryName,
            int expectedQuantity,
            int returnedQuantity,
            AccessoryReturnCondition returnCondition,
            String comments) {
        AssetReturnAccessory row = new AssetReturnAccessory();
        row.assetReturn = Objects.requireNonNull(assetReturn, "assetReturn");
        row.inventoryItemId = inventoryItemId;
        row.accessorySku = trimToNull(accessorySku);
        row.accessoryName = Objects.requireNonNull(accessoryName, "accessoryName").trim();
        row.expectedQuantity = Math.max(1, expectedQuantity);
        row.returnedQuantity = Math.max(0, Math.min(row.expectedQuantity, returnedQuantity));
        row.returnCondition = Objects.requireNonNull(returnCondition, "returnCondition");
        row.comments = trimToNull(comments);
        row.createdAt = Instant.now();
        return row;
    }

    private static String trimToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }

    public Long getId() { return id; }
    public AssetReturnRequest getAssetReturn() { return assetReturn; }
    public Long getInventoryItemId() { return inventoryItemId; }
    public String getAccessorySku() { return accessorySku; }
    public String getAccessoryName() { return accessoryName; }
    public int getExpectedQuantity() { return expectedQuantity; }
    public int getReturnedQuantity() { return returnedQuantity; }
    public AccessoryReturnCondition getReturnCondition() { return returnCondition; }
    public String getComments() { return comments; }
    public Instant getCreatedAt() { return createdAt; }
}

