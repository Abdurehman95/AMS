package com.asseterp.asset.software.api.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record CreateSoftwareInstallationRequest(
        @NotNull Long assetId,
        @NotNull Long softwareProductId,
        Long licenseAllocationId,
        @Size(max = 80) String installedVersion,
        LocalDate installationDate,
        @Size(max = 120) String installedBy,
        @Size(max = 2000) String notes
) {
}

