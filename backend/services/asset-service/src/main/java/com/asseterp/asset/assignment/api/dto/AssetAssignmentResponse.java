package com.asseterp.asset.assignment.api.dto;

import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import java.time.Instant;

public record AssetAssignmentResponse(
        Long id,
        Long assetId,
        String assetTag,
        String assetName,
        Long departmentId,
        String departmentCode,
        String departmentName,
        String custodianSubjectId,
        AssignmentStatus status,
        String assignedBy,
        Instant assignedAt,
        Instant confirmedAt,
        Instant endedAt,
        String endReason,
        Long transferRequestId
) {
    public static AssetAssignmentResponse from(AssetAssignment assignment) {
        return new AssetAssignmentResponse(
                assignment.getId(),
                assignment.getAsset().getId(),
                assignment.getAsset().getAssetTag(),
                assignment.getAsset().getName(),
                assignment.getDepartment().getId(),
                assignment.getDepartment().getCode(),
                assignment.getDepartment().getName(),
                assignment.getCustodianSubjectId(),
                assignment.getStatus(),
                assignment.getAssignedBy(),
                assignment.getAssignedAt(),
                assignment.getConfirmedAt(),
                assignment.getEndedAt(),
                assignment.getEndReason(),
                assignment.getTransferRequestId());
    }
}

