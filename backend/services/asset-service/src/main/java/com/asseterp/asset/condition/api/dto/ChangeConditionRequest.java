package com.asseterp.asset.condition.api.dto;

import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.condition.domain.ConditionChangeSource;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ChangeConditionRequest(
        @NotNull AssetCondition newCondition,
        @NotBlank @Size(max = 2000) String remarks,
        ConditionChangeSource source
) {
}

