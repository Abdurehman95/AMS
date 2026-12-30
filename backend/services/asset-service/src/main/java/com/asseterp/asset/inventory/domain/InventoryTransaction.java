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
import java.util.Objects;

@Entity
@Table(name = "inventory_transactions")
public class InventoryTransaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "inventory_item_id", nullable = false)
    private InventoryItem inventoryItem;

    @Enumerated(EnumType.STRING)
    @Column(name = "transaction_type", nullable = false, length = 20)
    private InventoryTransactionType transactionType;

    @Column(name = "quantity_delta", nullable = false)
    private int quantityDelta;

    @Column(name = "previous_available")
    private Integer previousAvailable;

    @Column(name = "resulting_available", nullable = false)
    private int resultingAvailable;

    @Column(name = "idempotency_key", length = 120)
    private String idempotencyKey;

    @Column(name = "reference_type", length = 50)
    private String referenceType;

    @Column(name = "reference_id", length = 100)
    private String referenceId;

    @Column(name = "custodian_subject_id", length = 100)
    private String custodianSubjectId;

    @Column(name = "notes")
    private String notes;

    @Column(name = "performed_by_subject_id", nullable = false, length = 100)
    private String performedBySubjectId;

    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;

    protected InventoryTransaction() {
    }

    public static InventoryTransaction create(
            InventoryItem item,
            InventoryTransactionType type,
            int quantityDelta,
            int resultingAvailable,
            String referenceType,
            String referenceId,
            String custodianSubjectId,
            String notes,
            String performedBySubjectId) {
        return create(item, type, quantityDelta, null, resultingAvailable, null,
                referenceType, referenceId, custodianSubjectId, notes, performedBySubjectId);
    }

    public static InventoryTransaction create(
            InventoryItem item,
            InventoryTransactionType type,
            int quantityDelta,
            Integer previousAvailable,
            int resultingAvailable,
            String idempotencyKey,
            String referenceType,
            String referenceId,
            String custodianSubjectId,
            String notes,
            String performedBySubjectId) {
        InventoryTransaction tx = new InventoryTransaction();
        tx.inventoryItem = Objects.requireNonNull(item, "item");
        tx.transactionType = Objects.requireNonNull(type, "type");
        tx.quantityDelta = quantityDelta;
        tx.previousAvailable = previousAvailable;
        tx.resultingAvailable = resultingAvailable;
        tx.idempotencyKey = (idempotencyKey == null || idempotencyKey.isBlank()) ? null : idempotencyKey.trim();
        tx.referenceType = referenceType;
        tx.referenceId = referenceId;
        tx.custodianSubjectId = (custodianSubjectId == null || custodianSubjectId.isBlank()) ? null : custodianSubjectId.trim();
        tx.notes = (notes == null || notes.isBlank()) ? null : notes.trim();
        tx.performedBySubjectId = Objects.requireNonNull(performedBySubjectId, "performedBySubjectId");
        tx.occurredAt = Instant.now();
        return tx;
    }

    public Long getId() { return id; }
    public InventoryItem getInventoryItem() { return inventoryItem; }
    public InventoryTransactionType getTransactionType() { return transactionType; }
    public int getQuantityDelta() { return quantityDelta; }
    public Integer getPreviousAvailable() { return previousAvailable; }
    public int getResultingAvailable() { return resultingAvailable; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public String getReferenceType() { return referenceType; }
    public String getReferenceId() { return referenceId; }
    public String getCustodianSubjectId() { return custodianSubjectId; }
    public String getNotes() { return notes; }
    public String getPerformedBySubjectId() { return performedBySubjectId; }
    public Instant getOccurredAt() { return occurredAt; }
}

