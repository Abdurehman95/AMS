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
        Instant completedAt,
        String completionNotes,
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
                req.getCompletedAt(),
                req.getCompletionNotes(),
                req.getTotalMaterialCost(),
                req.getVersion(),
                req.getCreatedAt());
    }
}

