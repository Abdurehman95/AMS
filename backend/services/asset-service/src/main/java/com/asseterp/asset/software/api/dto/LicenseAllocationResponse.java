package com.asseterp.asset.software.api.dto;

import com.asseterp.asset.software.domain.AllocationTargetType;
import com.asseterp.asset.software.domain.LicenseAllocation;
import com.asseterp.asset.software.domain.LicenseAllocationStatus;
import java.time.Instant;

public record LicenseAllocationResponse(
        Long id,
        Long softwareLicenseId,
        String licenseCode,
        String licenseName,
        Long softwareProductId,
        String productCode,
        String productName,
        AllocationTargetType allocationTargetType,
        Long employeeId,
        String employeeCode,
        String employeeName,
        Long assetId,
        String assetTag,
        String assetName,
        Long departmentId,
        String departmentCode,
        String departmentName,
        String allocatedBy,
        Instant allocatedAt,
        Instant deallocatedAt,
        String deallocatedBy,
        String deallocationReason,
        LicenseAllocationStatus status,
        String notes,
        Long reservationId,
        String reservationCode,
        Instant createdAt
) {
    public static LicenseAllocationResponse from(LicenseAllocation allocation) {
        return new LicenseAllocationResponse(
                allocation.getId(),
                allocation.getSoftwareLicense().getId(),
                allocation.getSoftwareLicense().getLicenseCode(),
                allocation.getSoftwareLicense().getLicenseName(),
                allocation.getSoftwareLicense().getSoftwareProduct().getId(),
                allocation.getSoftwareLicense().getSoftwareProduct().getProductCode(),
                allocation.getSoftwareLicense().getSoftwareProduct().getName(),
                allocation.getAllocationTargetType(),
                allocation.getEmployee() != null ? allocation.getEmployee().getId() : null,
                allocation.getEmployee() != null ? allocation.getEmployee().getEmployeeCode() : null,
                allocation.getEmployee() != null ? allocation.getEmployee().getFullName() : null,
                allocation.getAsset() != null ? allocation.getAsset().getId() : null,
                allocation.getAsset() != null ? allocation.getAsset().getAssetTag() : null,
                allocation.getAsset() != null ? allocation.getAsset().getName() : null,
                allocation.getDepartment() != null ? allocation.getDepartment().getId() : null,
                allocation.getDepartment() != null ? allocation.getDepartment().getCode() : null,
                allocation.getDepartment() != null ? allocation.getDepartment().getName() : null,
                allocation.getAllocatedBy(),
                allocation.getAllocatedAt(),
                allocation.getDeallocatedAt(),
                allocation.getDeallocatedBy(),
                allocation.getDeallocationReason(),
                allocation.getStatus(),
                allocation.getNotes(),
                allocation.getReservation() != null ? allocation.getReservation().getId() : null,
                allocation.getReservation() != null ? allocation.getReservation().getReservationCode() : null,
                allocation.getCreatedAt());
    }
}

