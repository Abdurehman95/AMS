package com.asseterp.asset.software.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record CreateLicenseRenewalRequest(
        @NotBlank @Size(max = 50) String renewalCode,
        @NotNull Long softwareLicenseId,
        @NotNull @Positive Integer requestedQuantity,
        LocalDate proposedExpirationDate,
        @PositiveOrZero BigDecimal estimatedCost,
        @NotBlank @Size(max = 2000) String justification
) {
}

