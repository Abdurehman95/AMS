package com.asseterp.asset.model.api.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateHardwareModelRequest(
        @NotBlank @Size(max = 50) String modelCode,
        @NotBlank @Size(max = 180) String modelName,
        @NotBlank @Size(max = 120) String manufacturer,
        @NotNull Long categoryId,
        @Size(max = 100) String productNumber,
        @Size(max = 150) String defaultProcessor,
        @Size(max = 80) String defaultRamSpec,
        @Size(max = 120) String defaultStorageSpec,
        @Size(max = 120) String defaultOperatingSystem,
        @Min(0) Integer defaultWarrantyMonths,
        String description) {
}

