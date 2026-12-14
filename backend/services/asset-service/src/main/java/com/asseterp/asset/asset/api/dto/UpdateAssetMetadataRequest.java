package com.asseterp.asset.asset.api.dto;

import jakarta.validation.constraints.Size;

public record UpdateAssetMetadataRequest(
        @Size(max = 180) String name,
        @Size(max = 2000) String description,
        @Size(max = 180) String location,
        @Size(max = 2000) String notes
) {
}

