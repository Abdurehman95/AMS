package com.asseterp.asset.transfer.api.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@JsonIgnoreProperties(ignoreUnknown = false)
public record SubmitTransferRequest(
        @NotNull Long assetId,
        @NotNull Long toDepartmentId,
        @NotBlank @Size(max = 100) String toCustodianSubjectId,
        @NotBlank @Size(max = 2000) String reason,
        @Size(max = 2000) String additionalNotes
) {
    public SubmitTransferRequest(Long assetId, Long toDepartmentId, String toCustodianSubjectId, String reason) {
        this(assetId, toDepartmentId, toCustodianSubjectId, reason, null);
    }
}

