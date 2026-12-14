package com.asseterp.asset.transfer.api.dto;

import com.asseterp.asset.transfer.domain.AssetTransferRequest;
import com.asseterp.asset.transfer.domain.TransferStatus;
import java.time.Instant;

public record AssetTransferResponse(
        Long id,
        Long assetId,
        String assetTag,
        Long fromDepartmentId,
        String fromDepartmentCode,
        Long toDepartmentId,
        String toDepartmentCode,
        String fromCustodianSubjectId,
        String toCustodianSubjectId,
        String requestedBySubjectId,
        String reason,
        Instant requestedAt,
        String decidedBySubjectId,
        Instant decidedAt,
        String decisionNotes,
        Instant processedAt,
        Instant receivedAt,
        TransferStatus status,
        long version
) {
    public static AssetTransferResponse from(AssetTransferRequest tr) {
        return new AssetTransferResponse(
                tr.getId(),
                tr.getAsset().getId(),
                tr.getAsset().getAssetTag(),
                tr.getFromDepartment().getId(),
                tr.getFromDepartment().getCode(),
                tr.getToDepartment().getId(),
                tr.getToDepartment().getCode(),
                tr.getFromCustodianSubjectId(),
                tr.getToCustodianSubjectId(),
                tr.getRequestedBySubjectId(),
                tr.getReason(),
                tr.getRequestedAt(),
                tr.getDecidedBySubjectId(),
                tr.getDecidedAt(),
                tr.getDecisionNotes(),
                tr.getProcessedAt(),
                tr.getReceivedAt(),
                tr.getStatus(),
                tr.getVersion());
    }
}

