package com.asseterp.asset.software.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record DeallocateLicenseRequest(
        @NotBlank @Size(max = 2000) String reason
) {
}

