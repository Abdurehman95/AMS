package com.asseterp.asset.kit.domain;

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

@Entity
@Table(name = "onboarding_kit_issue_lines")
public class OnboardingKitIssueLine {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "kit_issue_id", nullable = false)
    private OnboardingKitIssue kitIssue;

    @Enumerated(EnumType.STRING)
    @Column(name = "item_type", nullable = false, length = 25)
    private KitItemType itemType;

    @Column(name = "hardware_model_id")
    private Long hardwareModelId;

    @Column(name = "inventory_item_id")
    private Long inventoryItemId;

    @Column(name = "asset_id")
    private Long assetId;

    @Column(name = "asset_tag_snapshot", length = 60)
    private String assetTagSnapshot;

    @Column(name = "assignment_id")
    private Long assignmentId;

    @Column(name = "quantity_issued", nullable = false)
    private int quantityIssued;

    @Column(name = "notes")
    private String notes;

    protected OnboardingKitIssueLine() {
    }

    public static OnboardingKitIssueLine create(
            OnboardingKitIssue issue,
            KitItemType itemType,
            Long hardwareModelId,
            Long inventoryItemId,
            Long assetId,
            String assetTagSnapshot,
            Long assignmentId,
            int quantityIssued,
            String notes) {
        OnboardingKitIssueLine line = new OnboardingKitIssueLine();
        line.kitIssue = issue;
        line.itemType = itemType;
        line.hardwareModelId = hardwareModelId;
        line.inventoryItemId = inventoryItemId;
        line.assetId = assetId;
        line.assetTagSnapshot = assetTagSnapshot;
        line.assignmentId = assignmentId;
        line.quantityIssued = quantityIssued;
        line.notes = notes;
        return line;
    }

    public Long getId() { return id; }
    public KitItemType getItemType() { return itemType; }
    public Long getHardwareModelId() { return hardwareModelId; }
    public Long getInventoryItemId() { return inventoryItemId; }
    public Long getAssetId() { return assetId; }
    public String getAssetTagSnapshot() { return assetTagSnapshot; }
    public Long getAssignmentId() { return assignmentId; }
    public int getQuantityIssued() { return quantityIssued; }
    public String getNotes() { return notes; }
}

