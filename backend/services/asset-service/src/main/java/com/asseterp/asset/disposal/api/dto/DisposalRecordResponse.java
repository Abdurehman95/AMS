package com.asseterp.asset.disposal.api.dto;

import com.asseterp.asset.disposal.domain.DisposalRecord;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record DisposalRecordResponse(
        Long id,
        Long disposalRequestId,
        String disposalReference,
        Long assetId,
        String assetTag,
        String assetName,
        String disposalMethod,
        LocalDate disposalDate,
        BigDecimal disposalValue,
        String remarks,
        String recordedBySubjectId,
        Instant createdAt
) {
    public static DisposalRecordResponse from(DisposalRecord rec) {
        return new DisposalRecordResponse(
                rec.getId(),
                rec.getDisposalRequest().getId(),
                rec.getDisposalRequest().getDisposalReference(),
                rec.getAsset().getId(),
                rec.getAsset().getAssetTag(),
                rec.getAsset().getName(),
                rec.getDisposalMethod(),
                rec.getDisposalDate(),
                rec.getDisposalValue(),
                rec.getRemarks(),
                rec.getRecordedBySubjectId(),
                rec.getCreatedAt());
    }
}

