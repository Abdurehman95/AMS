package com.asseterp.asset.asset.api.dto;

import com.asseterp.asset.asset.domain.AssetCondition;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = false)
public record RegisterAssetBatchRequest(
        @NotNull Long receivedItemId,
        @NotNull(message = "Please select a hardware model.") Long hardwareModelId,
        Long categoryId,
        @NotEmpty(message = "Add at least one physical device to register.")
        List<@Valid DeviceEntry> devices
) {
    @JsonIgnoreProperties(ignoreUnknown = false)
    public record DeviceEntry(
            @NotBlank(message = "Please provide the required device identification information.")
            @Size(max = 180) String name,
            @Size(max = 2000) String description,
            @Size(max = 120) String serialNumber,
            LocalDate acquisitionDate,
            @PositiveOrZero BigDecimal acquisitionCost,
            @Pattern(regexp = "^[A-Z]{3}$", message = "currencyCode must be a 3-letter ISO code")
            String currencyCode,
            AssetCondition initialCondition,
            @Size(max = 180) String location,
            Long locationId,
            @Size(max = 2000) String notes,
            LocalDate warrantyStartDate,
            LocalDate warrantyExpiryDate,
            @Size(max = 150) String processor,
            @Size(max = 80) String ramSpec,
            @Size(max = 120) String storageSpec,
            @Size(max = 120) String operatingSystem,
            @Size(max = 2000) String otherSpecs,
            @Size(max = 60) String ipAddress,
            @Size(max = 60) String macAddress,
            @Size(max = 120) String hostname
    ) {
    }
}

