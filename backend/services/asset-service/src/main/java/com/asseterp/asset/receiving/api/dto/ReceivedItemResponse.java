package com.asseterp.asset.receiving.api.dto;

import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.receiving.domain.QualificationStatus;
import com.asseterp.asset.receiving.domain.ReceivedItem;
import com.asseterp.asset.receiving.domain.ReceivedItemType;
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
        ReceivedItemType itemType,
        String manufacturer,
        String model,
        String serialNumber,
        AssetCondition itemCondition,
        String softwarePublisher,
        String licenseType,
        String licensingModel,
        String licenseAgreementRef,
        VerificationStatus verificationStatus,
        String verificationNotes,
        String verifiedBy,
        Instant verifiedAt,
        QualificationStatus qualificationStatus,
        String qualificationNotes,
        String qualifiedBy,
        Instant qualifiedAt,
        Long qualifiedAssetId,
        long registeredAssetCount,
        int remainingAssetQuantity,
        Instant createdAt
) {
    public static ReceivedItemResponse from(ReceivedItem item) {
        long fallbackCount = item.getQualifiedAssetId() != null ? 1L : 0L;
        return from(item, fallbackCount);
    }

    public static ReceivedItemResponse from(ReceivedItem item, long registeredAssetCount) {
        int totalQty = item.getQuantity() != null ? item.getQuantity() : 0;
        long safeCount = Math.max(0L, registeredAssetCount);
        int remaining = Math.max(0, totalQty - (int) Math.min(Integer.MAX_VALUE, safeCount));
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
                item.getItemType(),
                item.getManufacturer(),
                item.getModel(),
                item.getSerialNumber(),
                item.getItemCondition(),
                item.getSoftwarePublisher(),
                item.getLicenseType(),
                item.getLicensingModel(),
                item.getLicenseAgreementRef(),
                item.getVerificationStatus(),
                item.getVerificationNotes(),
                item.getVerifiedBy(),
                item.getVerifiedAt(),
                item.getQualificationStatus(),
                item.getQualificationNotes(),
                item.getQualifiedBy(),
                item.getQualifiedAt(),
                item.getQualifiedAssetId(),
                safeCount,
                remaining,
                item.getCreatedAt());
    }
}
