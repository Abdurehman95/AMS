package com.asseterp.asset.asset.api.dto;

import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.category.domain.CategoryType;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record AssetResponse(
        Long id,
        String assetTag,
        String name,
        String description,
        Long categoryId,
        String categoryCode,
        String categoryName,
        CategoryType categoryType,
        Long receivedItemId,
        String serialNumber,
        String model,
        String manufacturer,
        LocalDate acquisitionDate,
        BigDecimal acquisitionCost,
        String currencyCode,
        AssetStatus status,
        AssetCondition currentCondition,
        String location,
        String notes,
        LocalDate warrantyStartDate,
        LocalDate warrantyExpiryDate,
        String processor,
        String ramSpec,
        String storageSpec,
        String operatingSystem,
        String otherSpecs,
        String ipAddress,
        String macAddress,
        String hostname,
        Long currentDepartmentId,
        String currentDepartmentCode,
        String currentCustodianSubjectId,
        Long hardwareModelId,
        String hardwareModelCode,
        String hardwareModelName,
        Long locationId,
        String locationName,
        long version,
        Instant createdAt,
        Instant updatedAt
) {
    public static AssetResponse from(Asset asset, AssetAssignment activeAssignment) {
        return new AssetResponse(
                asset.getId(),
                asset.getAssetTag(),
                asset.getName(),
                asset.getDescription(),
                asset.getCategory().getId(),
                asset.getCategory().getCode(),
                asset.getCategory().getName(),
                asset.getCategory().getCategoryType(),
                asset.getReceivedItem() != null ? asset.getReceivedItem().getId() : null,
                asset.getSerialNumber(),
                asset.getModel(),
                asset.getManufacturer(),
                asset.getAcquisitionDate(),
                asset.getAcquisitionCost(),
                asset.getCurrencyCode(),
                asset.getStatus(),
                asset.getCurrentCondition(),
                asset.getLocation(),
                asset.getNotes(),
                asset.getWarrantyStartDate(),
                asset.getWarrantyExpiryDate(),
                asset.getProcessor(),
                asset.getRamSpec(),
                asset.getStorageSpec(),
                asset.getOperatingSystem(),
                asset.getOtherSpecs(),
                asset.getIpAddress(),
                asset.getMacAddress(),
                asset.getHostname(),
                activeAssignment != null ? activeAssignment.getDepartment().getId() : null,
                activeAssignment != null ? activeAssignment.getDepartment().getCode() : null,
                activeAssignment != null ? activeAssignment.getCustodianSubjectId() : null,
                asset.getHardwareModel() != null ? asset.getHardwareModel().getId() : null,
                asset.getHardwareModel() != null ? asset.getHardwareModel().getModelCode() : null,
                asset.getHardwareModel() != null ? asset.getHardwareModel().getModelName() : null,
                asset.getLocationEntity() != null ? asset.getLocationEntity().getId() : null,
                asset.getLocationEntity() != null ? asset.getLocationEntity().getName() : asset.getLocation(),
                asset.getVersion(),
                asset.getCreatedAt(),
                asset.getUpdatedAt());
    }
}
