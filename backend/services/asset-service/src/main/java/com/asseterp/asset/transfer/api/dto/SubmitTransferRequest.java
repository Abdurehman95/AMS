package com.asseterp.asset.transfer.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record SubmitTransferRequest(
        @NotNull Long assetId,
        @NotNull Long toDepartmentId,
        @NotBlank @Size(max = 100) String toCustodianSubjectId,
        @NotBlank @Size(max = 2000) String reason
) {
}

