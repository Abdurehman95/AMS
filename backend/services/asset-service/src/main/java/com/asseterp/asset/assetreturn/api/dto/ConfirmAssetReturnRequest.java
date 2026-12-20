package com.asseterp.asset.assetreturn.api.dto;

import com.asseterp.asset.asset.domain.AssetCondition;
import jakarta.validation.constraints.Size;

public record ConfirmAssetReturnRequest(
        AssetCondition confirmedCondition,
        @Size(max = 2000) String confirmationNotes
) {
}

