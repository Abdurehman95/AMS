package com.asseterp.asset.category.api.dto;

import com.asseterp.asset.category.domain.CategoryType;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateAssetCategoryRequest(
        @NotBlank @Size(max = 30) String code,
        @NotBlank @Size(max = 120) String name,
        @Size(max = 2000) String description,
        CategoryType categoryType,
        @Min(1) Integer maxActivePerEmployee
) {
}

