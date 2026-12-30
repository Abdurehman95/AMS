package com.asseterp.asset.software.api.dto;

import com.asseterp.asset.software.domain.LicensingModel;
import com.asseterp.asset.software.domain.SoftwareLicense;
import com.asseterp.asset.software.domain.SoftwareLicenseStatus;
import com.asseterp.asset.software.domain.SoftwareLicenseType;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

public record SoftwareLicenseResponse(
        Long id,
        String licenseCode,
        Long softwareProductId,
        String productCode,
        String productName,
        String publisher,
        String licenseName,
        String vendor,
        SoftwareLicenseType licenseType,
        LicensingModel licensingModel,
        Integer purchasedQuantity,
        Integer allocatedQuantity,
        Integer reservedQuantity,
        Integer availableQuantity,
        LocalDate purchaseDate,
        LocalDate expirationDate,
        Long daysUntilExpiration,
        BigDecimal purchaseCost,
        String contractReference,
        String licenseKeyMasked,
        Long receivedItemId,
        SoftwareLicenseStatus status,
        SoftwareLicenseStatus effectiveStatus,
        String notes,
        long version,
        Instant createdAt,
        Instant updatedAt
) {
    public static SoftwareLicenseResponse from(SoftwareLicense license) {
        LocalDate exp = license.getExpirationDate();
        Long daysRemaining = exp != null ? ChronoUnit.DAYS.between(LocalDate.now(), exp) : null;
        return new SoftwareLicenseResponse(
                license.getId(),
                license.getLicenseCode(),
                license.getSoftwareProduct().getId(),
                license.getSoftwareProduct().getProductCode(),
                license.getSoftwareProduct().getName(),
                license.getSoftwareProduct().getPublisher(),
                license.getLicenseName(),
                license.getVendor(),
                license.getLicenseType(),
                license.getLicensingModel(),
                license.getPurchasedQuantity(),
                license.getAllocatedQuantity(),
                license.getReservedQuantity(),
                license.getAvailableQuantity(),
                license.getPurchaseDate(),
                exp,
                daysRemaining,
                license.getPurchaseCost(),
                license.getContractReference(),
                license.getLicenseKeyMasked(),
                license.getReceivedItem() != null ? license.getReceivedItem().getId() : null,
                license.getStatus(),
                license.getEffectiveStatus(),
                license.getNotes(),
                license.getVersion(),
                license.getCreatedAt(),
                license.getUpdatedAt());
    }
}

