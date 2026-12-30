package com.asseterp.asset.software.api.dto;

import com.asseterp.asset.software.domain.AllocationTargetType;
import com.asseterp.asset.software.domain.LicenseReservationStatus;
import com.asseterp.asset.software.domain.LicenseSeatReservation;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public final class LicenseReservationDtos {

    private LicenseReservationDtos() {
    }

    @JsonIgnoreProperties(ignoreUnknown = false)
    public record CreateLicenseReservationRequest(
            Long softwareRequestId,
            @NotNull Long softwareLicenseId,
            @NotNull AllocationTargetType allocationTargetType,
            Long employeeId,
            Long assetId,
            Long departmentId,
            Integer ttlHours,
            @Size(max = 2000) String notes
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = false)
    public record ReleaseLicenseReservationRequest(
            @NotBlank @Size(max = 2000) String reason
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = false)
    public record ConvertLicenseReservationRequest(
            @Size(max = 2000) String notes
    ) {
    }

    public record LicenseReservationResponse(
            Long id,
            String reservationCode,
            Long softwareRequestId,
            String requestNumber,
            Long softwareProductId,
            String productCode,
            String productName,
            Long softwareLicenseId,
            String licenseCode,
            String licenseName,
            AllocationTargetType allocationTargetType,
            Long employeeId,
            String employeeCode,
            String employeeName,
            Long assetId,
            String assetTag,
            String assetName,
            Long departmentId,
            String departmentCode,
            LicenseReservationStatus status,
            boolean protectedDuringInstall,
            String reservedBySubjectId,
            Instant reservedAt,
            Instant expiresAt,
            Instant releasedAt,
            Instant expiredAt,
            Instant convertedAt,
            Long licenseAllocationId,
            String releaseReason,
            String notes,
            long version
    ) {
        public static LicenseReservationResponse from(LicenseSeatReservation r) {
            return new LicenseReservationResponse(
                    r.getId(),
                    r.getReservationCode(),
                    r.getSoftwareRequest() != null ? r.getSoftwareRequest().getId() : null,
                    r.getSoftwareRequest() != null ? r.getSoftwareRequest().getRequestNumber() : null,
                    r.getSoftwareProduct().getId(),
                    r.getSoftwareProduct().getProductCode(),
                    r.getSoftwareProduct().getName(),
                    r.getSoftwareLicense().getId(),
                    r.getSoftwareLicense().getLicenseCode(),
                    r.getSoftwareLicense().getLicenseName(),
                    r.getAllocationTargetType(),
                    r.getEmployee() != null ? r.getEmployee().getId() : null,
                    r.getEmployee() != null ? r.getEmployee().getEmployeeCode() : null,
                    r.getEmployee() != null ? r.getEmployee().getFullName() : null,
                    r.getAsset() != null ? r.getAsset().getId() : null,
                    r.getAsset() != null ? r.getAsset().getAssetTag() : null,
                    r.getAsset() != null ? r.getAsset().getName() : null,
                    r.getDepartment() != null ? r.getDepartment().getId() : null,
                    r.getDepartment() != null ? r.getDepartment().getCode() : null,
                    r.getStatus(),
                    r.isProtectedDuringInstall(),
                    r.getReservedBySubjectId(),
                    r.getReservedAt(),
                    r.getExpiresAt(),
                    r.getReleasedAt(),
                    r.getExpiredAt(),
                    r.getConvertedAt(),
                    r.getLicenseAllocation() != null ? r.getLicenseAllocation().getId() : null,
                    r.getReleaseReason(),
                    r.getNotes(),
                    r.getVersion());
        }
    }

    public record ReservationExpirationRunResponse(
            int expiredCount,
            Instant checkedAt
    ) {
    }
}

