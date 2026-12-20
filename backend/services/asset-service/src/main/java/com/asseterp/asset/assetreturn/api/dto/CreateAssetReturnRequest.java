package com.asseterp.asset.assetreturn.api.dto;

import com.asseterp.asset.asset.domain.AssetCondition;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateAssetReturnRequest(
        @NotNull Long assignmentId,
        @NotBlank @Size(max = 2000) String returnReason,
        AssetCondition reportedCondition
) {
}

