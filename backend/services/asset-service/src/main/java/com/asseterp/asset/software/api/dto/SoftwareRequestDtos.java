package com.asseterp.asset.software.api.dto;

import com.asseterp.asset.software.domain.AllocationTargetType;
import com.asseterp.asset.software.domain.InstallationComplianceStatus;
import com.asseterp.asset.software.domain.InstallationTaskStatus;
import com.asseterp.asset.software.domain.LicenseActivationStatus;
import com.asseterp.asset.software.domain.PreliminaryLicenseStatus;
import com.asseterp.asset.software.domain.SoftwareRequest;
import com.asseterp.asset.software.domain.SoftwareRequestHistory;
import com.asseterp.asset.software.domain.SoftwareRequestStatus;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;

public final class SoftwareRequestDtos {

    private SoftwareRequestDtos() {
    }

    @JsonIgnoreProperties(ignoreUnknown = false)
    public record CreateSoftwareRequestPayload(
            @NotNull Long softwareProductId,
            @NotNull Long assetId,
            @NotBlank @Size(max = 2000) String justification,
            @Size(max = 2000) String notes
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = false)
    public record ReviewSoftwareRequestPayload(
            boolean approved,
            @Size(max = 2000) String remarks,
            Long softwareLicenseId,
            AllocationTargetType allocationTargetType
    ) {
        public ReviewSoftwareRequestPayload(boolean approved, String remarks) {
            this(approved, remarks, null, null);
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = false)
    public record ReserveRequestLicensePayload(
            Long softwareLicenseId,
            AllocationTargetType allocationTargetType,
            @Size(max = 2000) String notes
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = false)
    public record AssignSoftwareTaskPayload(
            @NotBlank @Size(max = 100) String technicianSubjectId,
            @Size(max = 1000) String reason
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = false)
    public record RecordSoftwareTaskResultPayload(
            boolean succeeded,
            @Size(max = 80) String installedVersion,
            LocalDate installationDate,
            @Size(max = 2000) String notes,
            @Size(max = 2000) String failureReason
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = false)
    public record AllocateRequestLicensePayload(
            @NotNull Long softwareLicenseId,
            @NotNull AllocationTargetType allocationTargetType,
            boolean activationRequired,
            @Size(max = 2000) String notes
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = false)
    public record RecordActivationPayload(
            @NotNull LicenseActivationStatus activationStatus,
            @Size(max = 2000) String notes
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = false)
    public record ConfirmSoftwareRequestPayload(
            @Size(max = 2000) String comments
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = false)
    public record ReportSoftwareProblemPayload(
            @NotBlank @Size(max = 2000) String reason
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = false)
    public record CancelSoftwareRequestPayload(
            @NotBlank @Size(max = 2000) String reason
    ) {
    }

    public record PreliminaryLicenseCheckResponse(
            Long softwareRequestId,
            boolean licenseRequired,
            PreliminaryLicenseStatus status,
            int availableEntitlementCount,
            int totalAvailableSeats,
            String note
    ) {
    }

    public record SoftwareRequestResponse(
            Long id,
            String requestNumber,
            Long softwareProductId,
            String productCode,
            String productName,
            String publisher,
            boolean licenseRequired,
            Long assetId,
            String assetTag,
            String assetName,
            Long employeeId,
            String employeeCode,
            String employeeName,
            String requesterSubjectId,
            Long departmentId,
            String departmentCode,
            String departmentName,
            String justification,
            String notes,
            SoftwareRequestStatus status,
            PreliminaryLicenseStatus preliminaryLicenseStatus,
            String preliminaryLicenseNote,
            String reviewedBySubjectId,
            Instant reviewedAt,
            String rejectionReason,
            InstallationTaskStatus installationTaskStatus,
            String assignedTechnicianSubjectId,
            String assignedBySubjectId,
            Instant assignedAt,
            Instant installationStartedAt,
            Instant installedAt,
            String installedVersion,
            String installationNotes,
            String installationFailureReason,
            Long softwareInstallationId,
            Long licenseReservationId,
            String reservationCode,
            String reservationStatus,
            Instant reservationExpiresAt,
            String reservedLicenseCode,
            boolean reservationProtectedDuringInstall,
            Long licenseAllocationId,
            String allocatedLicenseCode,
            boolean activationRequired,
            LicenseActivationStatus activationStatus,
            String activationNotes,
            String activatedBySubjectId,
            Instant activatedAt,
            InstallationComplianceStatus complianceStatus,
            String confirmedBySubjectId,
            Instant confirmedAt,
            String confirmationComments,
            Instant problemReportedAt,
            String problemReportReason,
            String cancelledBySubjectId,
            Instant cancelledAt,
            String cancellationReason,
            Instant submittedAt,
            long version
    ) {
        public static SoftwareRequestResponse from(SoftwareRequest r) {
            return new SoftwareRequestResponse(
                    r.getId(),
                    r.getRequestNumber(),
                    r.getSoftwareProduct().getId(),
                    r.getSoftwareProduct().getProductCode(),
                    r.getSoftwareProduct().getName(),
                    r.getSoftwareProduct().getPublisher(),
                    r.getSoftwareProduct().isLicenseRequired(),
                    r.getAsset().getId(),
                    r.getAsset().getAssetTag(),
                    r.getAsset().getName(),
                    r.getEmployee() != null ? r.getEmployee().getId() : null,
                    r.getEmployee() != null ? r.getEmployee().getEmployeeCode() : null,
                    r.getEmployee() != null ? r.getEmployee().getFullName() : null,
                    r.getRequesterSubjectId(),
                    r.getDepartment().getId(),
                    r.getDepartment().getCode(),
                    r.getDepartment().getName(),
                    r.getJustification(),
                    r.getNotes(),
                    r.getStatus(),
                    r.getPreliminaryLicenseStatus(),
                    r.getPreliminaryLicenseNote(),
                    r.getReviewedBySubjectId(),
                    r.getReviewedAt(),
                    r.getRejectionReason(),
                    r.getInstallationTaskStatus(),
                    r.getAssignedTechnicianSubjectId(),
                    r.getAssignedBySubjectId(),
                    r.getAssignedAt(),
                    r.getInstallationStartedAt(),
                    r.getInstalledAt(),
                    r.getInstalledVersion(),
                    r.getInstallationNotes(),
                    r.getInstallationFailureReason(),
                    r.getSoftwareInstallation() != null ? r.getSoftwareInstallation().getId() : null,
                    r.getLicenseReservation() != null ? r.getLicenseReservation().getId() : null,
                    r.getLicenseReservation() != null ? r.getLicenseReservation().getReservationCode() : null,
                    r.getLicenseReservation() != null ? r.getLicenseReservation().getStatus().name() : null,
                    r.getLicenseReservation() != null ? r.getLicenseReservation().getExpiresAt() : null,
                    r.getLicenseReservation() != null && r.getLicenseReservation().getSoftwareLicense() != null
                            ? r.getLicenseReservation().getSoftwareLicense().getLicenseCode() : null,
                    r.getLicenseReservation() != null && r.getLicenseReservation().isProtectedDuringInstall(),
                    r.getLicenseAllocation() != null ? r.getLicenseAllocation().getId() : null,
                    r.getLicenseAllocation() != null && r.getLicenseAllocation().getSoftwareLicense() != null
                            ? r.getLicenseAllocation().getSoftwareLicense().getLicenseCode() : null,
                    r.isActivationRequired(),
                    r.getActivationStatus(),
                    r.getActivationNotes(),
                    r.getActivatedBySubjectId(),
                    r.getActivatedAt(),
                    r.getComplianceStatus(),
                    r.getConfirmedBySubjectId(),
                    r.getConfirmedAt(),
                    r.getConfirmationComments(),
                    r.getProblemReportedAt(),
                    r.getProblemReportReason(),
                    r.getCancelledBySubjectId(),
                    r.getCancelledAt(),
                    r.getCancellationReason(),
                    r.getSubmittedAt(),
                    r.getVersion());
        }
    }

    public record SoftwareRequestHistoryResponse(
            Long id,
            String actorSubjectId,
            String action,
            String previousStatus,
            String newStatus,
            String remarks,
            Instant occurredAt
    ) {
        public static SoftwareRequestHistoryResponse from(SoftwareRequestHistory h) {
            return new SoftwareRequestHistoryResponse(
                    h.getId(),
                    h.getActorSubjectId(),
                    h.getAction(),
                    h.getPreviousStatus(),
                    h.getNewStatus(),
                    h.getRemarks(),
                    h.getOccurredAt());
        }
    }
}

