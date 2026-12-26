package com.asseterp.asset.transfer.api.dto;

import com.asseterp.asset.transfer.domain.AssetTransferHistory;
import java.time.Instant;

public record AssetTransferHistoryResponse(
        Long id,
        Long transferRequestId,
        Long assetId,
        String transferReference,
        String actorSubjectId,
        String action,
        String previousStatus,
        String newStatus,
        String remarks,
        Instant occurredAt
) {
    public static AssetTransferHistoryResponse from(AssetTransferHistory h) {
        return new AssetTransferHistoryResponse(
                h.getId(),
                h.getTransferRequestId(),
                h.getAssetId(),
                h.getTransferReference(),
                h.getActorSubjectId(),
                h.getAction(),
                h.getPreviousStatus(),
                h.getNewStatus(),
                h.getRemarks(),
                h.getOccurredAt());
    }
}

