package com.asseterp.asset.receiving.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record AddReceivedItemRequest(
        @NotNull Long receivingRecordId,
        @NotBlank @Size(max = 180) String itemName,
        @Size(max = 2000) String description,
        @NotNull @Positive Integer quantity,
        @PositiveOrZero BigDecimal unitCost
) {
}

