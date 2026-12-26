package com.asseterp.maintenance.request.api.dto;

import com.asseterp.maintenance.diagnosis.domain.RepairClassification;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;

public final class MaintenanceWorkflowDtos {

    private MaintenanceWorkflowDtos() {
    }

    public record AssignTechnicianDto(
            @NotBlank @Size(max = 100) String technicianSubjectId,
            @Size(max = 1000) String reason
    ) {
        public AssignTechnicianDto(String technicianSubjectId) {
            this(technicianSubjectId, null);
        }
    }

    public record UpdateMaintenanceStatusDto(
            @NotBlank String targetStatus,
            @Size(max = 2000) String notes
    ) {
    }

    public record RecordInspectionDto(
            @NotBlank @Size(max = 2000) String findings,
            @Size(max = 30) String conditionAssessment,
            @Size(max = 2000) String recommendation
    ) {
    }

    public record InspectionResponse(
            Long id,
            Long maintenanceRequestId,
            Instant inspectionDate,
            String inspectedBySubjectId,
            String findings,
            String conditionAssessment,
            String recommendation
    ) {
    }

    public record RecordDiagnosisDto(
            @NotBlank @Size(max = 2000) String faultDescription,
            @Size(max = 2000) String rootCause,
            @Size(max = 2000) String recommendedAction,
            boolean majorRepairRequired,
            RepairClassification repairClassification,
            @Size(max = 2000) String replacementDetails,
            @Size(max = 2000) String requiredParts,
            @PositiveOrZero BigDecimal estimatedCost
    ) {
        public RecordDiagnosisDto(
                String faultDescription,
                String rootCause,
                String recommendedAction,
                boolean majorRepairRequired) {
            this(faultDescription, rootCause, recommendedAction, majorRepairRequired,
                    majorRepairRequired
                            ? RepairClassification.MAJOR_REPLACEMENT
                            : RepairClassification.ROUTINE_REPAIR,
                    null, null, null);
        }
    }

    public record DiagnosisResponse(
            Long id,
            Long maintenanceRequestId,
            String diagnosedBySubjectId,
            String faultDescription,
            String rootCause,
            String recommendedAction,
            boolean majorRepairRequired,
            String repairClassification,
            String replacementDetails,
            String requiredParts,
            BigDecimal estimatedCost,
            Instant diagnosedAt
    ) {
    }

    public record RecordWorkDto(
            @NotBlank @Size(max = 2000) String workDescription,
            Instant workStartedAt,
            Instant workCompletedAt,
            @Size(max = 2000) String workResult,
            @PositiveOrZero BigDecimal laborCost
    ) {
    }

    public record WorkRecordResponse(
            Long id,
            Long maintenanceRequestId,
            String technicianSubjectId,
            String workDescription,
            Instant workStartedAt,
            Instant workCompletedAt,
            String workResult,
            BigDecimal laborCost,
            Instant createdAt
    ) {
    }

    public record CompleteMaintenanceDto(
            @NotBlank @Size(max = 2000) String completionNotes,
            @Size(max = 20) String resultingAssetCondition,
            @Size(max = 2000) String repairSummary,
            Long collectionLocationId
    ) {
        public CompleteMaintenanceDto(String completionNotes, String resultingAssetCondition) {
            this(completionNotes, resultingAssetCondition, null, null);
        }

        public CompleteMaintenanceDto(
                String completionNotes,
                String resultingAssetCondition,
                String repairSummary) {
            this(completionNotes, resultingAssetCondition, repairSummary, null);
        }
    }

    public record ConfirmReceiptDto(
            @Size(max = 2000) String remarks
    ) {
    }

    public record ReopenMaintenanceDto(
            @NotBlank @Size(max = 2000) String reason,
            com.asseterp.maintenance.request.domain.MaintenancePriority priority,
            boolean majorMaintenance
    ) {
    }

    public record AssignmentHistoryResponse(
            Long id,
            Long maintenanceRequestId,
            String previousTechnicianSubjectId,
            String assignedTechnicianSubjectId,
            String assignedBySubjectId,
            String reason,
            Instant assignedAt
    ) {
    }

    public record TechnicianAvailabilityResponse(
            String keycloakUserId,
            String username,
            String fullName,
            String email,
            String status,
            Long departmentId,
            String departmentCode,
            String departmentName,
            long activeWorkloadCount,
            boolean available
    ) {
    }

    public record SubmitApprovalDto(
            @Size(max = 2000) String remarks
    ) {
    }

    public record ApprovalDecisionDto(
            @Size(max = 2000) String remarks
    ) {
    }

    public record MaintenanceApprovalResponse(
            Long id,
            Long maintenanceRequestId,
            String requestedBySubjectId,
            String approvedBySubjectId,
            String approvalStatus,
            String approvalRemarks,
            Instant requestedAt,
            Instant decidedAt,
            String requestReference,
            Long assetId,
            String assetTagSnapshot,
            String priority,
            String problemDescription,
            String faultDescription,
            String rootCause,
            String recommendedAction,
            BigDecimal totalMaterialCost,
            String latestInspectionFindings,
            String latestInspectionCondition,
            String latestInspectionRecommendation,
            Long diagnosisId,
            String repairClassification,
            String replacementDetails,
            BigDecimal estimatedCost
    ) {
    }

    public record CreateSparePartDto(
            @NotBlank @Size(max = 50) String partCode,
            @NotBlank @Size(max = 150) String partName,
            @Size(max = 2000) String description,
            @NotBlank @Size(max = 30) String unitOfMeasure,
            @NotNull @PositiveOrZero BigDecimal availableQuantity,
            @PositiveOrZero BigDecimal minimumQuantity,
            @PositiveOrZero BigDecimal unitCost
    ) {
    }

    public record SparePartResponse(
            Long id,
            String partCode,
            String partName,
            String description,
            String unitOfMeasure,
            BigDecimal availableQuantity,
            BigDecimal minimumQuantity,
            BigDecimal unitCost,
            String status
    ) {
    }

    public record RecordMaterialUsageDto(
            @NotNull Long sparePartId,
            @NotNull BigDecimal quantityUsed
    ) {
    }

    public record MaterialUsageResponse(
            Long id,
            Long maintenanceRequestId,
            Long sparePartId,
            String partCode,
            String partName,
            String unitOfMeasure,
            BigDecimal quantityUsed,
            BigDecimal unitCostAtUsage,
            String recordedBySubjectId,
            Instant usedAt
    ) {
    }

    public record UpdateSparePartThresholdDto(BigDecimal minimumQuantity) {
    }

    public record RestockSparePartDto(@NotNull BigDecimal quantity) {
    }
}

