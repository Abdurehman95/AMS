package com.asseterp.asset.software.api.dto;

public record SoftwareSummaryResponse(
        long totalProducts,
        long activeProducts,
        long totalLicenses,
        long activeLicenses,
        long expiringSoonLicenses,
        long expiredLicenses,
        long perpetualLicenses,
        long totalPurchasedSeats,
        long totalAllocatedSeats,
        long totalAvailableSeats,
        long activeAllocations,
        long activeInstallations,
        long reviewRequiredInstallations,
        long nonCompliantInstallations,
        long pendingRenewals,
        long approvedRenewalsWaitingCompletion,
        long pendingAssetReturns
) {
}

