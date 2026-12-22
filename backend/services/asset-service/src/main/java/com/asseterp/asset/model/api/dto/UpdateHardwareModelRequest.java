package com.asseterp.asset.model.api.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

public record UpdateHardwareModelRequest(
        @Size(max = 180) String modelName,
        @Size(max = 120) String manufacturer,
        Long categoryId,
        @Size(max = 100) String productNumber,
        @Size(max = 150) String defaultProcessor,
        @Size(max = 80) String defaultRamSpec,
        @Size(max = 120) String defaultStorageSpec,
        @Size(max = 120) String defaultOperatingSystem,
        @Min(0) Integer defaultWarrantyMonths,
        String description) {
}

