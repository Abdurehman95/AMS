package com.asseterp.asset.offboarding.api.dto;

import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.offboarding.domain.OffboardingChecklistStatus;
import com.asseterp.asset.offboarding.domain.OffboardingItemStatus;
import com.asseterp.asset.offboarding.domain.OffboardingResourceType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;

public final class OffboardingDtos {

    private OffboardingDtos() {
    }

    public record InitiateOffboardingRequest(
            @NotBlank String employeeSubjectId,
            String notes) {
    }

    public record ResolveOffboardingItemRequest(
            @NotNull OffboardingItemStatus actionStatus,
            Integer returnedQuantity,
            AssetCondition condition,
            String exceptionReason,
            String evidenceReference,
            String notes) {
    }

    public record ApproveOffboardingExceptionRequest(
            @NotBlank String remarks) {
    }

    public record CloseOffboardingRequest(
            String notes) {
    }

    public record OffboardingItemResponse(
            Long id,
            OffboardingResourceType resourceType,
            Long assetId,
            Long assignmentId,
            Long licenseAllocationId,
            Long inventoryItemId,
            String resourceIdentifier,
            String resourceName,
            int expectedQuantity,
            int returnedQuantity,
            OffboardingItemStatus status,
            AssetCondition recordedCondition,
            String exceptionReason,
            String evidenceReference,
            String handledBySubjectId,
            Instant handledAt,
            String notes) {
    }

    public record OffboardingChecklistResponse(
            Long id,
            String checklistReference,
            String employeeSubjectId,
            Long departmentId,
            String departmentCode,
            String initiatedBySubjectId,
            OffboardingChecklistStatus status,
            Instant initiatedAt,
            Instant closedAt,
            String closedBySubjectId,
            String notes,
            int totalItems,
            int resolvedItems,
            int outstandingItems,
            List<OffboardingItemResponse> items,
            Long deactivationTaskId,
            String deactivationTaskReference,
            String deactivationTaskStatus,
            String deactivationCompletedBy,
            Instant deactivationCompletedAt) {
        public OffboardingChecklistResponse(
                Long id,
                String checklistReference,
                String employeeSubjectId,
                Long departmentId,
                String departmentCode,
                String initiatedBySubjectId,
                OffboardingChecklistStatus status,
                Instant initiatedAt,
                Instant closedAt,
                String closedBySubjectId,
                String notes,
                int totalItems,
                int resolvedItems,
                int outstandingItems,
                List<OffboardingItemResponse> items) {
            this(id, checklistReference, employeeSubjectId, departmentId, departmentCode,
                    initiatedBySubjectId, status, initiatedAt, closedAt, closedBySubjectId,
                    notes, totalItems, resolvedItems, outstandingItems, items,
                    null, null, null, null, null);
        }
    }
}

