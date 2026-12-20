package com.asseterp.asset.software.api.dto;

import jakarta.validation.constraints.Size;

public record RemoveSoftwareInstallationRequest(
        @Size(max = 2000) String notes
) {
}

