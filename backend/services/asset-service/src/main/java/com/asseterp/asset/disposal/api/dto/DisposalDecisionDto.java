package com.asseterp.asset.disposal.api.dto;

import jakarta.validation.constraints.Size;

public record DisposalDecisionDto(
        @Size(max = 2000) String notes
) {
}

