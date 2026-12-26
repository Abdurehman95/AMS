package com.asseterp.asset.disposal.api.dto;

import com.asseterp.asset.disposal.domain.AssetDisposalRequest;
import com.asseterp.asset.disposal.domain.DisposalRequestStatus;
import java.time.Instant;
import java.time.LocalDate;

public record DisposalRequestResponse(
        Long id,
        String disposalReference,
        Long assetId,
        String assetTag,
        String assetName,
        String requestedBySubjectId,
        String reason,
        LocalDate requestedDate,
        Instant submittedAt,
        String decidedBySubjectId,
        Instant decidedAt,
        String decisionNotes,
        DisposalRequestStatus status,
        long version,
        Instant createdAt
) {
    public static DisposalRequestResponse from(AssetDisposalRequest req) {
        return new DisposalRequestResponse(
                req.getId(),
                req.getDisposalReference(),
                req.getAsset().getId(),
                req.getAsset().getAssetTag(),
                req.getAsset().getName(),
                req.getRequestedBySubjectId(),
                req.getReason(),
                req.getRequestedDate(),
                req.getSubmittedAt(),
                req.getDecidedBySubjectId(),
                req.getDecidedAt(),
                req.getDecisionNotes(),
                req.getStatus(),
                req.getVersion(),
                req.getCreatedAt());
    }
}

