package com.asseterp.asset.asset.api.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

@JsonIgnoreProperties(ignoreUnknown = false)
public record UpdateAssetMetadataRequest(
        @Size(max = 180) String name,
        @Size(max = 2000) String description,
        @Size(max = 180) String location,
        @Size(max = 2000) String notes,
        @Size(max = 120) String serialNumber,
        @Size(max = 100) String model,
        @Size(max = 100) String manufacturer,
        LocalDate warrantyStartDate,
        LocalDate warrantyExpiryDate,
        @Size(max = 150) String processor,
        @Size(max = 80) String ramSpec,
        @Size(max = 120) String storageSpec,
        @Size(max = 120) String operatingSystem,
        @Size(max = 2000) String otherSpecs,
        @Size(max = 60) String ipAddress,
        @Size(max = 60) String macAddress,
        @Size(max = 120) String hostname,
        Long hardwareModelId,
        Long locationId
) {
    public UpdateAssetMetadataRequest(String name, String description, String location, String notes) {
        this(name, description, location, notes, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null);
    }

    public UpdateAssetMetadataRequest(
            String name, String description, String location, String notes,
            String serialNumber, String model, String manufacturer, LocalDate warrantyExpiryDate,
            String processor, String ramSpec, String storageSpec, String operatingSystem,
            String ipAddress, String macAddress, String hostname, Long hardwareModelId, Long locationId) {
        this(name, description, location, notes, serialNumber, model, manufacturer, null, warrantyExpiryDate,
                processor, ramSpec, storageSpec, operatingSystem, null, ipAddress, macAddress, hostname,
                hardwareModelId, locationId);
    }
}
