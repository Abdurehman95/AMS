package com.asseterp.asset.offboarding.domain;

import com.asseterp.asset.asset.domain.AssetCondition;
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
import java.time.Instant;

@Entity
@Table(name = "offboarding_checklist_items")
public class OffboardingChecklistItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "checklist_id", nullable = false)
    private OffboardingChecklist checklist;

    @Enumerated(EnumType.STRING)
    @Column(name = "resource_type", nullable = false, length = 25)
    private OffboardingResourceType resourceType;

    @Column(name = "asset_id")
    private Long assetId;

    @Column(name = "assignment_id")
    private Long assignmentId;

    @Column(name = "license_allocation_id")
    private Long licenseAllocationId;

    @Column(name = "inventory_item_id")
    private Long inventoryItemId;

    @Column(name = "resource_identifier", nullable = false, length = 120)
    private String resourceIdentifier;

    @Column(name = "resource_name", nullable = false, length = 200)
    private String resourceName;

    @Column(name = "expected_quantity", nullable = false)
    private int expectedQuantity;

    @Column(name = "returned_quantity", nullable = false)
    private int returnedQuantity;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 25)
    private OffboardingItemStatus status;

    @Enumerated(EnumType.STRING)
    @Column(name = "recorded_condition", length = 30)
    private AssetCondition recordedCondition;

    @Column(name = "exception_reason")
    private String exceptionReason;

    @Column(name = "evidence_reference", length = 255)
    private String evidenceReference;

    @Column(name = "handled_by_subject_id", length = 100)
    private String handledBySubjectId;

    @Column(name = "handled_at")
    private Instant handledAt;

    @Column(name = "notes")
    private String notes;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    protected OffboardingChecklistItem() {
    }

    public static OffboardingChecklistItem create(
            OffboardingChecklist checklist,
            OffboardingResourceType resourceType,
            Long assetId,
            Long assignmentId,
            Long licenseAllocationId,
            Long inventoryItemId,
            String resourceIdentifier,
            String resourceName,
            int expectedQuantity) {
        OffboardingChecklistItem item = new OffboardingChecklistItem();
        item.checklist = checklist;
        item.resourceType = resourceType;
        item.assetId = assetId;
        item.assignmentId = assignmentId;
        item.licenseAllocationId = licenseAllocationId;
        item.inventoryItemId = inventoryItemId;
        item.resourceIdentifier = resourceIdentifier;
        item.resourceName = resourceName;
        item.expectedQuantity = Math.max(1, expectedQuantity);
        item.returnedQuantity = 0;
        item.status = OffboardingItemStatus.PENDING;
        return item;
    }

    public boolean isTerminalResolved() {
        return status == OffboardingItemStatus.RETURNED
                || status == OffboardingItemStatus.RELEASED
                || status == OffboardingItemStatus.EXCEPTION_APPROVED;
    }

    public void resolve(
            OffboardingItemStatus nextStatus,
            int returnedQuantity,
            AssetCondition condition,
            String exceptionReason,
            String evidenceReference,
            String notes,
            String actorSubjectId) {
        this.status = nextStatus;
        this.returnedQuantity = Math.max(0, returnedQuantity);
        this.recordedCondition = condition;
        this.exceptionReason = (exceptionReason == null || exceptionReason.isBlank()) ? null : exceptionReason.trim();
        this.evidenceReference = (evidenceReference == null || evidenceReference.isBlank()) ? null : evidenceReference.trim();
        this.notes = (notes == null || notes.isBlank()) ? null : notes.trim();
        this.handledBySubjectId = actorSubjectId;
        this.handledAt = Instant.now();
    }

    public Long getId() { return id; }
    public OffboardingChecklist getChecklist() { return checklist; }
    public OffboardingResourceType getResourceType() { return resourceType; }
    public Long getAssetId() { return assetId; }
    public Long getAssignmentId() { return assignmentId; }
    public Long getLicenseAllocationId() { return licenseAllocationId; }
    public Long getInventoryItemId() { return inventoryItemId; }
    public String getResourceIdentifier() { return resourceIdentifier; }
    public String getResourceName() { return resourceName; }
    public int getExpectedQuantity() { return expectedQuantity; }
    public int getReturnedQuantity() { return returnedQuantity; }
    public OffboardingItemStatus getStatus() { return status; }
    public AssetCondition getRecordedCondition() { return recordedCondition; }
    public String getExceptionReason() { return exceptionReason; }
    public String getEvidenceReference() { return evidenceReference; }
    public String getHandledBySubjectId() { return handledBySubjectId; }
    public Instant getHandledAt() { return handledAt; }
    public String getNotes() { return notes; }
}

