package com.asseterp.asset.software.api.dto;

import com.asseterp.asset.software.domain.AllocationTargetType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateLicenseAllocationRequest(
        @NotNull Long softwareLicenseId,
        @NotNull AllocationTargetType allocationTargetType,
        Long employeeId,
        Long assetId,
        Long departmentId,
        @Size(max = 2000) String notes
) {
}

