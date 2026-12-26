package com.asseterp.asset.transfer.api.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.Size;

@JsonIgnoreProperties(ignoreUnknown = false)
public record ConfirmTransferReceiptRequest(
        @Size(max = 2000) String receiptRemarks,
        Long confirmedLocationId,
        @Size(max = 20) String observedCondition
) {
}

