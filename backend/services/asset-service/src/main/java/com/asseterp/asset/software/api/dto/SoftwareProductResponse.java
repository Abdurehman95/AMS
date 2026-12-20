package com.asseterp.asset.software.api.dto;

import com.asseterp.asset.software.domain.SoftwareProduct;
import java.time.Instant;

public record SoftwareProductResponse(
        Long id,
        String productCode,
        String name,
        String publisher,
        String versionFamily,
        Long categoryId,
        String categoryCode,
        String categoryName,
        boolean licenseRequired,
        String description,
        boolean active,
        long version,
        Instant createdAt,
        Instant updatedAt
) {
    public static SoftwareProductResponse from(SoftwareProduct product) {
        return new SoftwareProductResponse(
                product.getId(),
                product.getProductCode(),
                product.getName(),
                product.getPublisher(),
                product.getVersionFamily(),
                product.getCategory() != null ? product.getCategory().getId() : null,
                product.getCategory() != null ? product.getCategory().getCode() : null,
                product.getCategory() != null ? product.getCategory().getName() : null,
                product.isLicenseRequired(),
                product.getDescription(),
                product.isActive(),
                product.getVersion(),
                product.getCreatedAt(),
                product.getUpdatedAt());
    }
}

