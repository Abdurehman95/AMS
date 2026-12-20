package com.asseterp.asset.assetreturn.api.dto;

import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.assetreturn.domain.AssetReturnRequest;
import com.asseterp.asset.assetreturn.domain.AssetReturnStatus;
import java.time.Instant;

public record AssetReturnResponse(
        Long id,
        Long assignmentId,
        Long assetId,
        String assetTag,
        String assetName,
        Long departmentId,
        String departmentCode,
        String departmentName,
        String requestedBySubjectId,
        Instant requestedAt,
        String returnReason,
        AssetCondition reportedCondition,
        AssetReturnStatus status,
        String confirmedBySubjectId,
        Instant confirmedAt,
        AssetCondition confirmedCondition,
        String confirmationNotes,
        Instant createdAt
) {
    public static AssetReturnResponse from(AssetReturnRequest r) {
        return new AssetReturnResponse(
                r.getId(),
                r.getAssignment().getId(),
                r.getAsset().getId(),
                r.getAsset().getAssetTag(),
                r.getAsset().getName(),
                r.getDepartment().getId(),
                r.getDepartment().getCode(),
                r.getDepartment().getName(),
                r.getRequestedBySubjectId(),
                r.getRequestedAt(),
                r.getReturnReason(),
                r.getReportedCondition(),
                r.getStatus(),
                r.getConfirmedBySubjectId(),
                r.getConfirmedAt(),
                r.getConfirmedCondition(),
                r.getConfirmationNotes(),
                r.getCreatedAt());
    }
}

