package com.asseterp.asset.condition.api.dto;

import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.condition.domain.AssetConditionHistory;
import com.asseterp.asset.condition.domain.ConditionChangeSource;
import java.time.Instant;

public record AssetConditionHistoryResponse(
        Long id,
        Long assetId,
        AssetCondition previousCondition,
        AssetCondition newCondition,
        String remarks,
        String changedBySubjectId,
        Instant changedAt,
        ConditionChangeSource source
) {
    public static AssetConditionHistoryResponse from(AssetConditionHistory h) {
        return new AssetConditionHistoryResponse(
                h.getId(),
                h.getAsset().getId(),
                h.getPreviousCondition(),
                h.getNewCondition(),
                h.getRemarks(),
                h.getChangedBySubjectId(),
                h.getChangedAt(),
                h.getSource());
    }
}

