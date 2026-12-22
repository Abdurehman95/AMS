package com.asseterp.asset.model.api.dto;

import com.asseterp.asset.model.domain.HardwareModel;
import java.time.Instant;

public record HardwareModelResponse(
        Long id,
        String modelCode,
        String modelName,
        String manufacturer,
        Long categoryId,
        String categoryCode,
        String categoryName,
        String productNumber,
        String defaultProcessor,
        String defaultRamSpec,
        String defaultStorageSpec,
        String defaultOperatingSystem,
        Integer defaultWarrantyMonths,
        String description,
        boolean active,
        long linkedAssetCount,
        Instant createdAt,
        Instant updatedAt) {

    public static HardwareModelResponse from(HardwareModel m, long linkedAssetCount) {
        return new HardwareModelResponse(
                m.getId(),
                m.getModelCode(),
                m.getModelName(),
                m.getManufacturer(),
                m.getCategory().getId(),
                m.getCategory().getCode(),
                m.getCategory().getName(),
                m.getProductNumber(),
                m.getDefaultProcessor(),
                m.getDefaultRamSpec(),
                m.getDefaultStorageSpec(),
                m.getDefaultOperatingSystem(),
                m.getDefaultWarrantyMonths(),
                m.getDescription(),
                m.isActive(),
                linkedAssetCount,
                m.getCreatedAt(),
                m.getUpdatedAt());
    }
}

