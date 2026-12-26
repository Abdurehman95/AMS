package com.asseterp.asset.model.api.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

public record UpdateHardwareModelRequest(
        @Size(max = 180) String modelName,
        @Size(max = 120) String manufacturer,
        Long categoryId,
        @Size(max = 100) String productNumber,
        @Min(0) Integer defaultWarrantyMonths,
        String description) {
}
