package com.asseterp.asset.employee.api.dto;

import com.asseterp.asset.activity.api.dto.OperationalActivityResponse;
import com.asseterp.asset.assignment.api.dto.AssetAssignmentResponse;
import com.asseterp.asset.software.api.dto.LicenseAllocationResponse;
import java.time.Instant;
import java.util.List;

public final class EmployeeAssetSummaryDtos {

    private EmployeeAssetSummaryDtos() {
    }

    public record AssignedAccessoryHolding(
            Long inventoryItemId,
            String sku,
            String name,
            String unitOfMeasure,
            int netQuantity,
            Instant lastIssuedAt) {
    }

    public record EmployeeAssetSummaryResponse(
            String keycloakUserId,
            Long employeeId,
            String employeeCode,
            String fullName,
            String email,
            Long departmentId,
            String departmentCode,
            String departmentName,
            boolean active,
            List<AssetAssignmentResponse> activeHardwareAssignments,
            List<LicenseAllocationResponse> activeLicenseAllocations,
            List<AssignedAccessoryHolding> assignedAccessories,
            List<AssetAssignmentResponse> historicalAssignments,
            List<LicenseAllocationResponse> releasedLicenseAllocations,
            List<OperationalActivityResponse> recentActivity) {
    }
}

