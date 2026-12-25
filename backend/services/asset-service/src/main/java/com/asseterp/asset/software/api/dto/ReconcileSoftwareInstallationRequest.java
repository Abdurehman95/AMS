package com.asseterp.asset.software.api.dto;

public record ReconcileSoftwareInstallationRequest(
        Long licenseAllocationId,
        String notes
) {
}

