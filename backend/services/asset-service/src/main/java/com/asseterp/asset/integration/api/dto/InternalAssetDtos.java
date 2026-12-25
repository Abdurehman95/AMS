package com.asseterp.asset.integration.api.dto;

import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.domain.AssetStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public final class InternalAssetDtos {

    private InternalAssetDtos() {
    }

    public record AssetEligibilityResponse(
            Long assetId,
            String assetTag,
            String name,
            AssetStatus status,
            AssetCondition condition,
            boolean eligible,
            String reason,
            Long currentDepartmentId,
            String currentDepartmentCode,
            String currentCustodianSubjectId
    ) {
    }

    public record AssetSummaryResponse(
            Long assetId,
            String assetTag,
            String name,
            String categoryCode,
            String categoryName,
            AssetStatus status,
            AssetCondition condition,
            String location,
            Long currentDepartmentId,
            String currentDepartmentCode,
            String currentCustodianSubjectId
    ) {
    }

    public record AssetStatusTransitionRequest(
            @NotNull AssetStatus targetStatus,
            AssetCondition newCondition,
            @NotBlank @Size(max = 500) String reason,
            @NotBlank @Size(max = 100) String sourceReference
    ) {
    }

    public record AssetStatusTransitionResponse(
            Long assetId,
            AssetStatus previousStatus,
            AssetStatus currentStatus,
            String sourceReference,
            Instant changedAt
    ) {
    }

    public record TechnicianAccountResponse(
            String keycloakUserId,
            String username,
            String fullName,
            String email,
            String status,
            Long departmentId,
            String departmentCode,
            String departmentName
    ) {
    }

    public record LocationSummaryResponse(
            Long id,
            String code,
            String name,
            String address,
            boolean active
    ) {
    }
}

