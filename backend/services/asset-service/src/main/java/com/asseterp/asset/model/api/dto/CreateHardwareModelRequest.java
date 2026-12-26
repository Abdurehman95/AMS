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
        @Min(0) Integer defaultWarrantyMonths,
        String description) {
}
