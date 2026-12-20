package com.asseterp.asset.software.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SoftwareProductRequest(
        @NotBlank @Size(max = 40) String productCode,
        @NotBlank @Size(max = 180) String name,
        @NotBlank @Size(max = 150) String publisher,
        @Size(max = 80) String versionFamily,
        Long categoryId,
        Boolean licenseRequired,
        @Size(max = 2000) String description,
        Boolean active
) {
}

