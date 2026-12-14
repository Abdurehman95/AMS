package com.asseterp.asset.category.api.dto;

import com.asseterp.asset.category.domain.AssetCategory;
import java.time.Instant;

public record AssetCategoryResponse(
        Long id,
        String code,
        String name,
        String description,
        boolean active,
        long version,
        Instant createdAt,
        Instant updatedAt
) {
    public static AssetCategoryResponse from(AssetCategory category) {
        return new AssetCategoryResponse(
                category.getId(),
                category.getCode(),
                category.getName(),
                category.getDescription(),
                category.isActive(),
                category.getVersion(),
                category.getCreatedAt(),
                category.getUpdatedAt());
    }
}

