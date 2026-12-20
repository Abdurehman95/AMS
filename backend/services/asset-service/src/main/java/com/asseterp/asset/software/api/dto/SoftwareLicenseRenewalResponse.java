package com.asseterp.asset.software.api.dto;

import com.asseterp.asset.software.domain.RenewalRequestStatus;
import com.asseterp.asset.software.domain.SoftwareLicenseRenewal;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record SoftwareLicenseRenewalResponse(
        Long id,
        String renewalCode,
        Long softwareLicenseId,
        String licenseCode,
        String licenseName,
        Long softwareProductId,
        String productName,
        String requestedBySubjectId,
        Instant requestedAt,
        Integer requestedQuantity,
        LocalDate proposedExpirationDate,
        BigDecimal estimatedCost,
        String justification,
        Integer previousQuantity,
        LocalDate previousExpirationDate,
        RenewalRequestStatus status,
        String decidedBySubjectId,
        Instant decidedAt,
        String decisionNotes,
        String completedBySubjectId,
        Instant completedAt,
        String renewalContractReference,
        Instant createdAt
) {
    public static SoftwareLicenseRenewalResponse from(SoftwareLicenseRenewal r) {
        return new SoftwareLicenseRenewalResponse(
                r.getId(),
                r.getRenewalCode(),
                r.getSoftwareLicense().getId(),
                r.getSoftwareLicense().getLicenseCode(),
                r.getSoftwareLicense().getLicenseName(),
                r.getSoftwareLicense().getSoftwareProduct().getId(),
                r.getSoftwareLicense().getSoftwareProduct().getName(),
                r.getRequestedBySubjectId(),
                r.getRequestedAt(),
                r.getRequestedQuantity(),
                r.getProposedExpirationDate(),
                r.getEstimatedCost(),
                r.getJustification(),
                r.getPreviousQuantity(),
                r.getPreviousExpirationDate(),
                r.getStatus(),
                r.getDecidedBySubjectId(),
                r.getDecidedAt(),
                r.getDecisionNotes(),
                r.getCompletedBySubjectId(),
                r.getCompletedAt(),
                r.getRenewalContractReference(),
                r.getCreatedAt());
    }
}

