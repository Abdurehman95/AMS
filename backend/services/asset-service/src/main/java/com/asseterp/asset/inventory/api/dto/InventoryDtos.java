package com.asseterp.asset.inventory.api.dto;

import com.asseterp.asset.inventory.domain.InventoryAlertStatus;
import com.asseterp.asset.inventory.domain.InventoryItemType;
import com.asseterp.asset.inventory.domain.InventoryTransactionType;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public final class InventoryDtos {

    private InventoryDtos() {
    }

    @JsonIgnoreProperties(ignoreUnknown = false)
    public record CreateInventoryItemRequest(
            @NotBlank @Size(max = 180) String name,
            @NotNull InventoryItemType itemType,
            Long categoryId,
            Long locationId,
            String description,
            @Size(max = 40) String unitOfMeasure,
            @Min(0) int initialQuantity,
            @Min(0) int minimumQuantity) {
    }

    @JsonIgnoreProperties(ignoreUnknown = false)
    public record UpdateInventoryItemRequest(
            @Size(max = 180) String name,
            Long categoryId,
            Long locationId,
            String description,
            @Size(max = 40) String unitOfMeasure,
            @Min(0) Integer minimumQuantity,
            Boolean active) {
    }

    public record InventoryTransactionRequest(
            @NotNull InventoryTransactionType transactionType,
            @Min(1) int quantity,
            String referenceType,
            String referenceId,
            String custodianSubjectId,
            String notes,
            @Size(max = 120) String idempotencyKey) {
        public InventoryTransactionRequest(
                InventoryTransactionType transactionType,
                int quantity,
                String referenceType,
                String referenceId,
                String custodianSubjectId,
                String notes) {
            this(transactionType, quantity, referenceType, referenceId, custodianSubjectId, notes, null);
        }
    }

    public record InventoryItemResponse(
            Long id,
            String sku,
            String name,
            InventoryItemType itemType,
            Long categoryId,
            String categoryName,
            Long locationId,
            String locationName,
            String description,
            String unitOfMeasure,
            int availableQuantity,
            int reservedQuantity,
            int damagedQuantity,
            int minimumQuantity,
            boolean lowStock,
            boolean active,
            Instant createdAt,
            Instant updatedAt) {
    }

    public record InventoryTransactionResponse(
            Long id,
            Long inventoryItemId,
            String sku,
            String itemName,
            InventoryTransactionType transactionType,
            int quantityDelta,
            Integer previousAvailable,
            int resultingAvailable,
            String idempotencyKey,
            String referenceType,
            String referenceId,
            String custodianSubjectId,
            String notes,
            String performedBySubjectId,
            Instant occurredAt) {
    }

    public record InventoryAlertResponse(
            Long id,
            Long inventoryItemId,
            String sku,
            String itemName,
            InventoryItemType itemType,
            InventoryAlertStatus alertStatus,
            int availableQuantity,
            int minimumQuantity,
            String message,
            Instant triggeredAt,
            Instant resolvedAt,
            String resolvedBySubjectId) {
    }
}

