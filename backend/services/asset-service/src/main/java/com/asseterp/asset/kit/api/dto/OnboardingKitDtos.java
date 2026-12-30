package com.asseterp.asset.kit.api.dto;

import com.asseterp.asset.kit.domain.KitIssueStatus;
import com.asseterp.asset.kit.domain.KitItemType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class OnboardingKitDtos {

    private OnboardingKitDtos() {
    }

    public record KitItemInput(
            @NotNull KitItemType itemType,
            Long hardwareModelId,
            Long inventoryItemId,
            @Min(1) int quantity,
            String notes) {
    }

    public record CreateOnboardingKitRequest(
            @NotBlank @Size(max = 50) String code,
            @NotBlank @Size(max = 160) String name,
            String description,
            @NotEmpty @Valid List<KitItemInput> items) {
    }

    public record UpdateOnboardingKitRequest(
            @Size(max = 160) String name,
            String description,
            Boolean active,
            @Valid List<KitItemInput> items) {
    }

    public record IssueKitAssetSelection(
            @NotNull Long hardwareModelId,
            @NotNull Long assetId) {
    }

    public record IssueOnboardingKitRequest(
            @NotBlank String employeeSubjectId,
            @NotNull Long departmentId,
            String idempotencyKey,
            @Valid List<IssueKitAssetSelection> selectedAssets,
            Boolean allowPartial,
            String notes,
            List<Long> exceptionRequestIds) {
        public IssueOnboardingKitRequest(
                String employeeSubjectId,
                Long departmentId,
                String idempotencyKey,
                List<IssueKitAssetSelection> selectedAssets,
                Boolean allowPartial,
                String notes) {
            this(employeeSubjectId, departmentId, idempotencyKey, selectedAssets, allowPartial, notes, null);
        }
    }

    public record KitItemResponse(
            Long id,
            KitItemType itemType,
            Long hardwareModelId,
            String hardwareModelName,
            Long inventoryItemId,
            String inventoryItemName,
            int quantity,
            String notes,
            Long categoryId,
            String categoryName,
            Integer maxActivePerEmployee) {
        public KitItemResponse(
                Long id,
                KitItemType itemType,
                Long hardwareModelId,
                String hardwareModelName,
                Long inventoryItemId,
                String inventoryItemName,
                int quantity,
                String notes) {
            this(id, itemType, hardwareModelId, hardwareModelName, inventoryItemId, inventoryItemName,
                    quantity, notes, null, null, null);
        }
    }

    public record OnboardingKitResponse(
            Long id,
            String code,
            String name,
            String description,
            boolean active,
            List<KitItemResponse> items,
            Instant createdAt,
            Instant updatedAt) {
    }

    public record CandidateAssetSummary(
            Long assetId,
            String assetTag,
            String name,
            String serialNumber,
            String location) {
    }

    public record KitItemAvailability(
            KitItemType itemType,
            Long referenceId,
            String referenceName,
            int requiredQuantity,
            int availableQuantity,
            boolean sufficient,
            List<CandidateAssetSummary> candidateAssets) {
    }

    public record KitAvailabilityResponse(
            Long kitId,
            String kitName,
            boolean fullyAvailable,
            List<KitItemAvailability> items) {
    }

    public record KitIssueLineResponse(
            Long id,
            KitItemType itemType,
            Long hardwareModelId,
            Long inventoryItemId,
            Long assetId,
            String assetTagSnapshot,
            Long assignmentId,
            int quantityIssued,
            String notes) {
    }

    public record OnboardingKitIssueResponse(
            Long id,
            String issueReference,
            Long kitId,
            String kitNameSnapshot,
            String employeeSubjectId,
            Long departmentId,
            String departmentCode,
            KitIssueStatus status,
            String issuedBySubjectId,
            Instant issuedAt,
            String notes,
            List<KitIssueLineResponse> lines) {
    }
}

