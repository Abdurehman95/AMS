package com.asseterp.asset.assignment.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record EndAssignmentRequest(
        @NotBlank @Size(max = 1000) String reason
) {
}

