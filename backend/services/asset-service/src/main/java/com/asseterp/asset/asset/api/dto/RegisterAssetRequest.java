package com.asseterp.asset.asset.api.dto;

import com.asseterp.asset.asset.domain.AssetCondition;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record RegisterAssetRequest(
        @NotNull Long receivedItemId,
        @NotBlank @Size(max = 60) String assetTag,
        @NotBlank @Size(max = 180) String name,
        @Size(max = 2000) String description,
        @NotNull Long categoryId,
        @Size(max = 120) String serialNumber,
        @Size(max = 100) String model,
        @Size(max = 100) String manufacturer,
        LocalDate acquisitionDate,
        @PositiveOrZero BigDecimal acquisitionCost,
        @Pattern(regexp = "^[A-Z]{3}$", message = "currencyCode must be a 3-letter ISO code") String currencyCode,
        AssetCondition initialCondition,
        @Size(max = 180) String location,
        @Size(max = 2000) String notes
) {
}

