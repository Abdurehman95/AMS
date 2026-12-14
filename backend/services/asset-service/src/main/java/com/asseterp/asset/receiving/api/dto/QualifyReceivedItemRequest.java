package com.asseterp.asset.receiving.api.dto;

import com.asseterp.asset.receiving.domain.QualificationStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record QualifyReceivedItemRequest(
        @NotNull QualificationStatus outcome,
        @Size(max = 2000) String notes
) {
}

