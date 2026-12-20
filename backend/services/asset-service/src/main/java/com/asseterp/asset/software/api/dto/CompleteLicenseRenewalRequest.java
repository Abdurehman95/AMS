package com.asseterp.asset.software.api.dto;

import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record CompleteLicenseRenewalRequest(
        @Positive Integer finalizedQuantity,
        LocalDate finalizedExpirationDate,
        @PositiveOrZero BigDecimal finalizedCost,
        @Size(max = 150) String renewalContractReference
) {
}

