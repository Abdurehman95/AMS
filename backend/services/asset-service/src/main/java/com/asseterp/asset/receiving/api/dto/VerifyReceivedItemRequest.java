package com.asseterp.asset.receiving.api.dto;

import com.asseterp.asset.receiving.domain.VerificationStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record VerifyReceivedItemRequest(
        @NotNull VerificationStatus outcome,
        @Size(max = 2000) String notes
) {
}

