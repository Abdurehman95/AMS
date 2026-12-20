package com.asseterp.asset.receiving.api.dto;

import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.receiving.domain.ReceivedItemType;
import com.asseterp.asset.receiving.domain.ReceivingType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record CreateReceivingRecordRequest(
        @NotBlank @Size(max = 50) String receivingReference,
        @NotNull ReceivingType receivingType,
        @Size(max = 100) String sourceReference,
        @NotNull LocalDate receivedDate,
        @Size(max = 180) String sourceName,
        @Size(max = 2000) String description,
        @Valid List<ItemInput> items
) {
    public record ItemInput(
            @NotBlank @Size(max = 180) String itemName,
            @Size(max = 2000) String description,
            @NotNull @Positive Integer quantity,
            @PositiveOrZero BigDecimal unitCost,
            ReceivedItemType itemType,
            @Size(max = 120) String manufacturer,
            @Size(max = 120) String model,
            @Size(max = 120) String serialNumber,
            AssetCondition itemCondition,
            @Size(max = 150) String softwarePublisher,
            @Size(max = 40) String licenseType,
            @Size(max = 40) String licensingModel,
            @Size(max = 150) String licenseAgreementRef
    ) {
        public ItemInput(String itemName, String description, Integer quantity, BigDecimal unitCost) {
            this(itemName, description, quantity, unitCost, ReceivedItemType.HARDWARE,
                    null, null, null, null, null, null, null, null);
        }
    }
}
