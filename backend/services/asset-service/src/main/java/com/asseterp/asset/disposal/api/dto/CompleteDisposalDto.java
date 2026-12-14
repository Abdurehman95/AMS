package com.asseterp.asset.disposal.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record CompleteDisposalDto(
        @NotBlank @Size(max = 50) String disposalMethod,
        LocalDate disposalDate,
        @PositiveOrZero BigDecimal disposalValue,
        @Size(max = 2000) String remarks
) {
}

