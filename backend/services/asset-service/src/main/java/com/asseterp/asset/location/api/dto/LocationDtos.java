package com.asseterp.asset.location.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class LocationDtos {

    private LocationDtos() {
    }

    public record CreateLocationRequest(
            @NotBlank @Size(max = 50) String code,
            @NotBlank @Size(max = 160) String name,
            Long parentLocationId,
            @Size(max = 255) String address,
            String description) {
    }

    public record UpdateLocationRequest(
            @Size(max = 160) String name,
            Long parentLocationId,
            Boolean clearParentLocation,
            @Size(max = 255) String address,
            String description) {
    }

    public record MoveAssetLocationRequest(
            @NotNull Long locationId,
            @NotBlank @Size(max = 1000) String reason,
            Long transferRequestId) {
    }

    public record LocationResponse(
            Long id,
            String code,
            String name,
            Long parentLocationId,
            String parentLocationName,
            String address,
            String description,
            boolean active,
            long assetCount,
            java.time.Instant createdAt,
            java.time.Instant updatedAt) {
    }

    public record AssetLocationHistoryResponse(
            Long id,
            Long assetId,
            Long previousLocationId,
            String previousLocationName,
            Long newLocationId,
            String newLocationName,
            String reason,
            java.time.Instant effectiveDate,
            String movedBySubjectId,
            Long transferRequestId) {
    }
}

