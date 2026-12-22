package com.asseterp.asset.kit.domain;

import com.asseterp.asset.inventory.domain.InventoryItem;
import com.asseterp.asset.model.domain.HardwareModel;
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
import java.util.Objects;

@Entity
@Table(name = "onboarding_kit_items")
public class OnboardingKitItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "kit_id", nullable = false)
    private OnboardingKit kit;

    @Enumerated(EnumType.STRING)
    @Column(name = "item_type", nullable = false, length = 25)
    private KitItemType itemType;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "hardware_model_id")
    private HardwareModel hardwareModel;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "inventory_item_id")
    private InventoryItem inventoryItem;

    @Column(name = "quantity", nullable = false)
    private int quantity;

    @Column(name = "notes")
    private String notes;

    protected OnboardingKitItem() {
    }

    public static OnboardingKitItem forHardwareModel(OnboardingKit kit, HardwareModel model, int quantity, String notes) {
        OnboardingKitItem item = new OnboardingKitItem();
        item.kit = Objects.requireNonNull(kit, "kit");
        item.itemType = KitItemType.HARDWARE_MODEL;
        item.hardwareModel = Objects.requireNonNull(model, "model");
        item.quantity = quantity;
        item.notes = (notes == null || notes.isBlank()) ? null : notes.trim();
        return item;
    }

    public static OnboardingKitItem forInventoryItem(OnboardingKit kit, InventoryItem inv, int quantity, String notes) {
        OnboardingKitItem item = new OnboardingKitItem();
        item.kit = Objects.requireNonNull(kit, "kit");
        item.itemType = KitItemType.INVENTORY_ITEM;
        item.inventoryItem = Objects.requireNonNull(inv, "inv");
        item.quantity = quantity;
        item.notes = (notes == null || notes.isBlank()) ? null : notes.trim();
        return item;
    }

    public Long getId() { return id; }
    public OnboardingKit getKit() { return kit; }
    public KitItemType getItemType() { return itemType; }
    public HardwareModel getHardwareModel() { return hardwareModel; }
    public InventoryItem getInventoryItem() { return inventoryItem; }
    public int getQuantity() { return quantity; }
    public String getNotes() { return notes; }
}

