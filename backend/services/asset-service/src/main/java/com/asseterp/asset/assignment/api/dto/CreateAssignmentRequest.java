package com.asseterp.asset.assignment.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateAssignmentRequest(
        @NotNull Long assetId,
        @NotNull Long departmentId,
        @NotBlank @Size(max = 100) String custodianSubjectId
) {
}

