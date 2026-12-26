package com.asseterp.asset.software.api.dto;

import com.asseterp.asset.software.domain.LicensingModel;
import com.asseterp.asset.software.domain.SoftwareLicenseType;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

@JsonIgnoreProperties(ignoreUnknown = false)
public record CreateSoftwareLicenseRequest(
        @NotNull Long softwareProductId,
        @NotBlank @Size(max = 200) String licenseName,
        @Size(max = 150) String vendor,
        @NotNull SoftwareLicenseType licenseType,
        @NotNull LicensingModel licensingModel,
        @NotNull @Positive Integer purchasedQuantity,
        LocalDate purchaseDate,
        LocalDate expirationDate,
        @PositiveOrZero BigDecimal purchaseCost,
        @Size(max = 150) String contractReference,
        @Size(max = 2000) String rawLicenseKey,
        Long receivedItemId,
        @Size(max = 2000) String notes
) {
}

