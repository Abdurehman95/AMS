package com.asseterp.asset.assignment.api.dto;

import com.asseterp.asset.assignment.domain.AssignmentExceptionStatus;
import com.asseterp.asset.assignment.domain.AssignmentLimitException;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class AssignmentPolicyDtos {

    private AssignmentPolicyDtos() {
    }

    public record CreateAssignmentExceptionRequest(
            @NotBlank @Size(max = 100) String custodianSubjectId,
            @NotNull Long departmentId,
            @NotNull Long assetCategoryId,
            Long assetId,
            @NotBlank @Size(max = 2000) String reason
    ) {
    }

    public record DecideAssignmentExceptionRequest(
            @NotNull Boolean approved,
            @Size(max = 2000) String notes
    ) {
    }

    public record AssignmentExceptionResponse(
            Long id,
            String exceptionReference,
            String custodianSubjectId,
            Long departmentId,
            String departmentCode,
            String departmentName,
            Long assetCategoryId,
            String assetCategoryCode,
            String assetCategoryName,
            Long assetId,
            String assetTag,
            String assetName,
            String requestedBySubjectId,
            String reason,
            AssignmentExceptionStatus status,
            int currentActiveCount,
            int policyLimit,
            String decidedBySubjectId,
            Instant decidedAt,
            String decisionNotes,
            Long consumedAssignmentId,
            Instant consumedAt,
            Instant createdAt
    ) {
        public static AssignmentExceptionResponse from(AssignmentLimitException e) {
            return new AssignmentExceptionResponse(
                    e.getId(),
                    e.getExceptionReference(),
                    e.getCustodianSubjectId(),
                    e.getDepartment().getId(),
                    e.getDepartment().getCode(),
                    e.getDepartment().getName(),
                    e.getAssetCategory().getId(),
                    e.getAssetCategory().getCode(),
                    e.getAssetCategory().getName(),
                    e.getAsset() != null ? e.getAsset().getId() : null,
                    e.getAsset() != null ? e.getAsset().getAssetTag() : null,
                    e.getAsset() != null ? e.getAsset().getName() : null,
                    e.getRequestedBySubjectId(),
                    e.getReason(),
                    e.getStatus(),
                    e.getCurrentActiveCount(),
                    e.getPolicyLimit(),
                    e.getDecidedBySubjectId(),
                    e.getDecidedAt(),
                    e.getDecisionNotes(),
                    e.getConsumedAssignmentId(),
                    e.getConsumedAt(),
                    e.getCreatedAt());
        }
    }

    public record CategoryAssignmentUsage(
            Long categoryId,
            String categoryCode,
            String categoryName,
            long activeCount,
            long pendingCount,
            long totalOpenCount,
            Integer maxActivePerEmployee,
            boolean limitReached
    ) {
    }

    public record AssignedAssetSnapshot(
            Long assignmentId,
            Long assetId,
            String assetTag,
            String assetName,
            Long categoryId,
            String categoryCode,
            String categoryName,
            String status
    ) {
    }

    public record CustodianAssignmentSummaryResponse(
            String custodianSubjectId,
            long totalOpenCount,
            List<CategoryAssignmentUsage> categoryUsage,
            List<AssignedAssetSnapshot> assignedAssets,
            List<AssignmentExceptionResponse> approvedExceptions
    ) {
    }
}

