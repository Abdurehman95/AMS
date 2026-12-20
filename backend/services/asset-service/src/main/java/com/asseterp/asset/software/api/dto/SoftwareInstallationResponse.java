package com.asseterp.asset.software.api.dto;

import com.asseterp.asset.software.domain.InstallationComplianceStatus;
import com.asseterp.asset.software.domain.InstallationStatus;
import com.asseterp.asset.software.domain.SoftwareInstallation;
import java.time.Instant;
import java.time.LocalDate;

public record SoftwareInstallationResponse(
        Long id,
        Long assetId,
        String assetTag,
        String assetName,
        String assetHostname,
        Long softwareProductId,
        String productCode,
        String productName,
        String publisher,
        Long licenseAllocationId,
        Long softwareLicenseId,
        String licenseCode,
        String installedVersion,
        LocalDate installationDate,
        String installedBy,
        InstallationComplianceStatus complianceStatus,
        InstallationStatus status,
        Instant removedAt,
        String removedBy,
        String notes,
        Instant createdAt
) {
    public static SoftwareInstallationResponse from(SoftwareInstallation inst) {
        return new SoftwareInstallationResponse(
                inst.getId(),
                inst.getAsset().getId(),
                inst.getAsset().getAssetTag(),
                inst.getAsset().getName(),
                inst.getAsset().getHostname(),
                inst.getSoftwareProduct().getId(),
                inst.getSoftwareProduct().getProductCode(),
                inst.getSoftwareProduct().getName(),
                inst.getSoftwareProduct().getPublisher(),
                inst.getLicenseAllocation() != null ? inst.getLicenseAllocation().getId() : null,
                inst.getLicenseAllocation() != null ? inst.getLicenseAllocation().getSoftwareLicense().getId() : null,
                inst.getLicenseAllocation() != null ? inst.getLicenseAllocation().getSoftwareLicense().getLicenseCode() : null,
                inst.getInstalledVersion(),
                inst.getInstallationDate(),
                inst.getInstalledBy(),
                inst.getComplianceStatus(),
                inst.getStatus(),
                inst.getRemovedAt(),
                inst.getRemovedBy(),
                inst.getNotes(),
                inst.getCreatedAt());
    }
}

