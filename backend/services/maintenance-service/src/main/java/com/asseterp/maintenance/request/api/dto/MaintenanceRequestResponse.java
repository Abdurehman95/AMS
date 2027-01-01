package com.asseterp.maintenance.request.api.dto;

import com.asseterp.maintenance.request.domain.MaintenancePriority;
import com.asseterp.maintenance.request.domain.MaintenanceRequest;
import com.asseterp.maintenance.request.domain.MaintenanceStatus;
import java.math.BigDecimal;
import java.time.Instant;

public record MaintenanceRequestResponse(
        Long id,
        String requestReference,
        Long assetId,
        String assetTagSnapshot,
        String requestedBySubjectId,
        Instant requestDate,
        String problemDescription,
        MaintenancePriority priority,
        boolean majorMaintenance,
        MaintenanceStatus status,
        String assignedTechnicianSubjectId,
        String assignedBySubjectId,
        Instant assignedAt,
        Long departmentId,
        String departmentCode,
        String custodianSubjectId,
        Instant completedAt,
        String repairSummary,
        String completionNotes,
        String resultingAssetCondition,
        Long collectionLocationId,
        String collectionLocationCode,
        String collectionLocationName,
        Instant receiptConfirmedAt,
        String receiptConfirmedBySubjectId,
        Long reopenedFromRequestId,
        Long assetReturnId,
        String assetReturnReference,
        BigDecimal totalMaterialCost,
        long version,
        Instant createdAt
) {
    public static MaintenanceRequestResponse from(MaintenanceRequest req) {
        return new MaintenanceRequestResponse(
                req.getId(),
                req.getRequestReference(),
                req.getAssetId(),
                req.getAssetTagSnapshot(),
                req.getRequestedBySubjectId(),
                req.getRequestDate(),
                req.getProblemDescription(),
                req.getPriority(),
                req.isMajorMaintenance(),
                req.getStatus(),
                req.getAssignedTechnicianSubjectId(),
                req.getAssignedBySubjectId(),
                req.getAssignedAt(),
                req.getDepartmentId(),
                req.getDepartmentCode(),
                req.getCustodianSubjectId(),
                req.getCompletedAt(),
                req.getRepairSummary(),
                req.getCompletionNotes(),
                req.getResultingAssetCondition(),
                req.getCollectionLocationId(),
                req.getCollectionLocationCode(),
                req.getCollectionLocationName(),
                req.getReceiptConfirmedAt(),
                req.getReceiptConfirmedBySubjectId(),
                req.getReopenedFromRequestId(),
                req.getAssetReturnId(),
                req.getAssetReturnReference(),
                req.getTotalMaterialCost(),
                req.getVersion(),
                req.getCreatedAt());
    }
}

