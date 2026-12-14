package com.asseterp.asset.receiving.api.dto;

import com.asseterp.asset.receiving.domain.ReceivingRecord;
import com.asseterp.asset.receiving.domain.ReceivingRecordStatus;
import com.asseterp.asset.receiving.domain.ReceivingType;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record ReceivingRecordResponse(
        Long id,
        String receivingReference,
        ReceivingType receivingType,
        String sourceReference,
        LocalDate receivedDate,
        String sourceName,
        String description,
        String receivedBy,
        ReceivingRecordStatus status,
        List<ReceivedItemResponse> items,
        Instant createdAt
) {
    public static ReceivingRecordResponse from(ReceivingRecord record, List<ReceivedItemResponse> items) {
        return new ReceivingRecordResponse(
                record.getId(),
                record.getReceivingReference(),
                record.getReceivingType(),
                record.getSourceReference(),
                record.getReceivedDate(),
                record.getSourceName(),
                record.getDescription(),
                record.getReceivedBy(),
                record.getStatus(),
                items,
                record.getCreatedAt());
    }
}

