package com.asseterp.asset.transfer.api.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record TransferDecisionRequest(
        @NotNull Boolean approved,
        @Size(max = 2000) String notes
) {
}

