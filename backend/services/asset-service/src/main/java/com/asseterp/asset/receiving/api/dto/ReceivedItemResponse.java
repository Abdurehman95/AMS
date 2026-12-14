package com.asseterp.asset.receiving.api.dto;

import com.asseterp.asset.receiving.domain.QualificationStatus;
import com.asseterp.asset.receiving.domain.ReceivedItem;
import com.asseterp.asset.receiving.domain.ReceivingType;
import com.asseterp.asset.receiving.domain.VerificationStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record ReceivedItemResponse(
        Long id,
        Long receivingRecordId,
        String receivingReference,
        ReceivingType receivingType,
        LocalDate receivedDate,
        String sourceName,
        String itemName,
        String description,
        Integer quantity,
        BigDecimal unitCost,
        VerificationStatus verificationStatus,
        String verificationNotes,
        String verifiedBy,
        Instant verifiedAt,
        QualificationStatus qualificationStatus,
        String qualificationNotes,
        String qualifiedBy,
        Instant qualifiedAt,
        Long qualifiedAssetId,
        Instant createdAt
) {
    public static ReceivedItemResponse from(ReceivedItem item) {
        return new ReceivedItemResponse(
                item.getId(),
                item.getReceivingRecord().getId(),
                item.getReceivingRecord().getReceivingReference(),
                item.getReceivingRecord().getReceivingType(),
                item.getReceivingRecord().getReceivedDate(),
                item.getReceivingRecord().getSourceName(),
                item.getItemName(),
                item.getDescription(),
                item.getQuantity(),
                item.getUnitCost(),
                item.getVerificationStatus(),
                item.getVerificationNotes(),
                item.getVerifiedBy(),
                item.getVerifiedAt(),
                item.getQualificationStatus(),
                item.getQualificationNotes(),
                item.getQualifiedBy(),
                item.getQualifiedAt(),
                item.getQualifiedAssetId(),
                item.getCreatedAt());
    }
}

