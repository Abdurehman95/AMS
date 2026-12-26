package com.asseterp.asset.disposal.api.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

@JsonIgnoreProperties(ignoreUnknown = false)
public record CreateDisposalRequestDto(
        @NotNull Long assetId,
        @NotBlank @Size(max = 2000) String reason,
        LocalDate requestedDate,
        boolean submitForApproval
) {
}

