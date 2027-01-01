package com.asseterp.asset.assetreturn.api.dto;

import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.assetreturn.domain.AccessoryReturnCondition;
import com.asseterp.asset.assetreturn.domain.AcknowledgmentStatus;
import com.asseterp.asset.assetreturn.domain.AssetReturnStatus;
import com.asseterp.asset.assetreturn.domain.CheckInCondition;
import com.asseterp.asset.assetreturn.domain.CheckInReturnReason;
import com.asseterp.asset.assetreturn.domain.FunctionalCheckStatus;
import com.asseterp.asset.assetreturn.domain.MaintenanceReferralStatus;
import com.asseterp.asset.assetreturn.domain.ReadinessCheckStatus;
import com.asseterp.asset.assetreturn.domain.ReadinessResult;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class AssetCheckInDtos {

    private AssetCheckInDtos() {
    }

    public record IssuedAccessoryItem(
            Long inventoryItemId,
            String sku,
            String name,
            String unitOfMeasure,
            int netQuantity) {
    }

    public record VerifyAssetCheckInResponse(
            Long assetId,
            String assetTag,
            String assetName,
            String hardwareModel,
            String serialNumber,
            Long categoryId,
            String categoryName,
            AssetStatus currentAssetStatus,
            AssetCondition currentAssetCondition,
            String manufacturer,
            String description,
            String processor,
            String ramSpec,
            String storageSpec,
            String operatingSystem,
            String otherSpecs,
            String location,
            LocalDate acquisitionDate,
            String acquisitionType,
            LocalDate warrantyStartDate,
            LocalDate warrantyExpiryDate,
            Long assignmentId,
            Instant assignedAt,
            Long departmentId,
            String departmentCode,
            String departmentName,
            String employeeSubjectId,
            Long employeeId,
            String employeeCode,
            String employeeName,
            int activeDeviceLicenseCount,
            List<IssuedAccessoryItem> issuedAccessories,
            Long existingDraftReturnId,
            String existingDraftReturnRef) {
    }

    public record AccessoryInspectionInput(
            Long inventoryItemId,
            String accessorySku,
            @NotBlank @Size(max = 200) String accessoryName,
            @Min(1) int expectedQuantity,
            @Min(0) int returnedQuantity,
            @NotNull AccessoryReturnCondition returnCondition,
            @Size(max = 1000) String comments) {
    }

    public record ChecklistItemDto(
            @NotBlank @Size(max = 60) String itemKey,
            @NotBlank @Size(max = 120) String label,
            @NotBlank @Size(max = 30) String status,
            @Size(max = 500) String notes) {
    }

    public record FunctionalCheckDto(
            @NotBlank @Size(max = 60) String checkKey,
            @NotBlank @Size(max = 120) String label,
            @NotNull FunctionalCheckStatus result,
            @Size(max = 500) String notes) {
    }

    public record SaveReceiptRequest(
            @NotBlank @Size(max = 80) String assetTag,
            @NotNull CheckInReturnReason returnReasonCode,
            @Size(max = 500) String returnReason,
            @NotNull Boolean physicalReceiptConfirmed,
            @NotNull Boolean tagMatchesDatabase,
            @NotNull Boolean serialModelVerified,
            @NotBlank @Size(max = 180) String actualPresenterName,
            @Size(max = 100) String actualPresenterSubjectId,
            Boolean thirdPartyReturn,
            @Size(max = 2000) String discrepancyNotes) {
    }

    public record SaveInspectionRequest(
            @NotBlank @Size(max = 80) String assetTag,
            CheckInReturnReason returnReasonCode,
            @Size(max = 500) String returnReason,
            @NotNull CheckInCondition inspectionCondition,
            @Size(max = 2000) String inspectionComments,
            List<@Valid AccessoryInspectionInput> accessories,
            List<@Valid ChecklistItemDto> physicalChecklist,
            List<@Valid FunctionalCheckDto> functionalChecks) {
    }

    public record SaveAcknowledgmentRequest(
            @NotNull AcknowledgmentStatus status,
            @Size(max = 2000) String comments,
            @Size(max = 1000) String unavailableReason,
            @Size(max = 255) String witnessInformation) {
    }

    public record ConfirmCheckInRequest(
            @Size(max = 2000) String confirmationNotes) {
    }

    public record SubmitReadinessRequest(
            @NotNull Boolean physicalUsable,
            @NotNull ReadinessCheckStatus backupStatus,
            @NotNull ReadinessCheckStatus dataWipeStatus,
            @NotNull ReadinessCheckStatus licenseReleaseStatus,
            @NotNull Boolean accessoriesReviewed,
            @Size(max = 2000) String readinessComments) {
    }

    public record CheckInAccessoryResponse(
            Long id,
            Long inventoryItemId,
            String accessorySku,
            String accessoryName,
            int expectedQuantity,
            int returnedQuantity,
            AccessoryReturnCondition returnCondition,
            String comments) {
    }

    public record CheckInAttachmentResponse(
            Long id,
            Long assetDocumentId,
            String fileName,
            String contentType,
            String uploadedBySubjectId,
            Instant uploadedAt) {
    }

    public record ReadinessAssessmentResponse(
            Long id,
            String assessedBySubjectId,
            boolean physicalUsable,
            ReadinessCheckStatus backupStatus,
            ReadinessCheckStatus dataWipeStatus,
            ReadinessCheckStatus licenseReleaseStatus,
            boolean accessoriesReviewed,
            String readinessComments,
            ReadinessResult readinessResult,
            List<String> outstandingChecks,
            Instant assessedAt) {
    }

    public record CheckInDetailResponse(
            Long id,
            String returnReference,
            AssetReturnStatus status,
            String channel,
            Long assetId,
            String assetTag,
            String assetName,
            String hardwareModel,
            String serialNumber,
            String categoryName,
            AssetStatus currentAssetStatus,
            AssetCondition currentAssetCondition,
            String manufacturer,
            String description,
            String processor,
            String ramSpec,
            String storageSpec,
            String operatingSystem,
            String otherSpecs,
            String location,
            LocalDate acquisitionDate,
            String acquisitionType,
            LocalDate warrantyStartDate,
            LocalDate warrantyExpiryDate,
            Long assignmentId,
            Instant assignedAt,
            String assignmentStatus,
            Long departmentId,
            String departmentCode,
            String departmentName,
            Long employeeId,
            String employeeCode,
            String employeeName,
            String employeeSubjectId,
            String returnReason,
            CheckInCondition inspectionCondition,
            String inspectionComments,
            String inspectedBySubjectId,
            Instant inspectedAt,
            AcknowledgmentStatus acknowledgmentStatus,
            String acknowledgmentComments,
            String acknowledgedBySubjectId,
            Instant acknowledgedAt,
            String unavailableReason,
            String witnessInformation,
            String confirmedBySubjectId,
            Instant confirmedAt,
            String confirmationNotes,
            String readinessStatus,
            Long maintenanceRequestId,
            String maintenanceRequestReference,
            MaintenanceReferralStatus maintenanceReferralStatus,
            String maintenanceReferralError,
            int activeDeviceLicenseCount,
            List<CheckInAccessoryResponse> accessories,
            List<CheckInAttachmentResponse> attachments,
            ReadinessAssessmentResponse readinessAssessment,
            CheckInReturnReason returnReasonCode,
            boolean physicalReceiptConfirmed,
            Instant physicalReceiptConfirmedAt,
            String physicalReceiptConfirmedBySubjectId,
            boolean tagMatchesDatabase,
            boolean serialModelVerified,
            String actualPresenterName,
            String actualPresenterSubjectId,
            boolean thirdPartyReturn,
            String discrepancyNotes,
            List<ChecklistItemDto> physicalChecklist,
            List<FunctionalCheckDto> functionalChecks) {
    }
}

