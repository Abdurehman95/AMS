package com.asseterp.asset.transfer.api.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@JsonIgnoreProperties(ignoreUnknown = false)
public record TransferActionReasonRequest(
        @NotBlank @Size(max = 2000) String reason
) {
}

