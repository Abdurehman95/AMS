package com.asseterp.asset.software.application;

import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.software.api.dto.CompleteLicenseRenewalRequest;
import com.asseterp.asset.software.api.dto.CreateLicenseRenewalRequest;
import com.asseterp.asset.software.api.dto.DecideLicenseRenewalRequest;
import com.asseterp.asset.software.api.dto.SoftwareLicenseRenewalResponse;
import com.asseterp.asset.software.domain.RenewalRequestStatus;
import com.asseterp.asset.software.domain.SoftwareLicense;
import com.asseterp.asset.software.domain.SoftwareLicenseRenewal;
import com.asseterp.asset.software.domain.SoftwareLicenseStatus;
import com.asseterp.asset.software.persistence.SoftwareLicenseRenewalRepository;
import com.asseterp.asset.software.persistence.SoftwareLicenseRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import jakarta.persistence.criteria.Predicate;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SoftwareLicenseRenewalService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "renewalCode", "requestedAt", "decidedAt", "status", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "requestedAt").and(Sort.by(Sort.Direction.DESC, "id"));

    private final SoftwareLicenseRenewalRepository renewalRepository;
    private final SoftwareLicenseRepository licenseRepository;
    private final SoftwareComplianceService complianceService;
    private final AuditPublisher auditPublisher;

    public SoftwareLicenseRenewalService(
            SoftwareLicenseRenewalRepository renewalRepository,
            SoftwareLicenseRepository licenseRepository,
            SoftwareComplianceService complianceService,
            AuditPublisher auditPublisher) {
        this.renewalRepository = renewalRepository;
        this.licenseRepository = licenseRepository;
        this.complianceService = complianceService;
        this.auditPublisher = auditPublisher;
    }

    @Transactional
    public SoftwareLicenseRenewalResponse submit(CreateLicenseRenewalRequest request, String actorSubjectId) {
        String code = request.renewalCode().trim().toUpperCase(Locale.ROOT);
        if (renewalRepository.existsByRenewalCodeIgnoreCase(code)) {
            throw new ResourceConflictException(
                    "RENEWAL_CODE_EXISTS",
                    "License renewal with code '" + code + "' already exists.");
        }

        SoftwareLicense license = licenseRepository.findWithDetailsById(request.softwareLicenseId())
                .orElseThrow(() -> new ResourceNotFoundException("Software license not found: " + request.softwareLicenseId()));

        if (license.getStatus() == SoftwareLicenseStatus.RETIRED) {
            throw new ResourceConflictException(
                    "LICENSE_RETIRED",
                    "Retired licenses cannot be renewed.");
        }

        if (renewalRepository.existsBySoftwareLicenseIdAndStatusIn(
                license.getId(),
                List.of(RenewalRequestStatus.PENDING_APPROVAL, RenewalRequestStatus.APPROVED))) {
            throw new ResourceConflictException(
                    "RENEWAL_ALREADY_IN_PROGRESS",
                    "A pending or approved renewal already exists for license " + license.getLicenseCode() + ".");
        }

        if (request.requestedQuantity() < license.getAllocatedQuantity()) {
            throw new BusinessRuleException(
                    "REQUESTED_BELOW_ALLOCATED",
                    HttpStatus.BAD_REQUEST,
                    "Requested renewal quantity cannot be less than active allocations (" + license.getAllocatedQuantity() + ").");
        }

        try {
            SoftwareLicenseRenewal saved = renewalRepository.saveAndFlush(SoftwareLicenseRenewal.submit(
                    code,
                    license,
                    actorSubjectId,
                    request.requestedQuantity(),
                    request.proposedExpirationDate(),
                    request.estimatedCost(),
                    request.justification()));

            auditPublisher.publish("SOFTWARE_LICENSE_RENEWAL", saved.getId(), "SUBMIT_LICENSE_RENEWAL",
                    Map.of("renewalCode", saved.getRenewalCode(),
                            "licenseCode", license.getLicenseCode(),
                            "requestedQuantity", saved.getRequestedQuantity()));

            return SoftwareLicenseRenewalResponse.from(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "RENEWAL_CODE_EXISTS",
                    "License renewal code conflicts with an existing record.");
        }
    }

    @Transactional
    public SoftwareLicenseRenewalResponse decide(
            Long renewalId,
            boolean approved,
            DecideLicenseRenewalRequest request,
            String actorSubjectId) {
        SoftwareLicenseRenewal renewal = renewalRepository.findWithDetailsById(renewalId)
                .orElseThrow(() -> new ResourceNotFoundException("License renewal not found: " + renewalId));

        if (renewal.getStatus() != RenewalRequestStatus.PENDING_APPROVAL) {
            throw new ResourceConflictException(
                    "RENEWAL_NOT_PENDING",
                    "Only PENDING_APPROVAL license renewals can be decided.");
        }

        if (actorSubjectId.equals(renewal.getRequestedBySubjectId())) {
            throw new ForbiddenOperationException(
                    "SELF_APPROVAL_FORBIDDEN",
                    "The requester of a software license renewal cannot approve or reject their own request.");
        }

        String notes = request != null ? request.decisionNotes() : null;
        if (!approved && (notes == null || notes.isBlank())) {
            throw new BusinessRuleException(
                    "REJECTION_NOTES_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "Decision notes are required when rejecting a software license renewal.");
        }

        renewal.decide(approved, actorSubjectId, notes);
        SoftwareLicenseRenewal saved = renewalRepository.saveAndFlush(renewal);

        auditPublisher.publish("SOFTWARE_LICENSE_RENEWAL", saved.getId(),
                approved ? "APPROVE_LICENSE_RENEWAL" : "REJECT_LICENSE_RENEWAL",
                Map.of("renewalCode", saved.getRenewalCode(),
                        "licenseCode", saved.getSoftwareLicense().getLicenseCode(),
                        "status", saved.getStatus().name()));

        return SoftwareLicenseRenewalResponse.from(saved);
    }

    @Transactional
    public SoftwareLicenseRenewalResponse complete(
            Long renewalId,
            CompleteLicenseRenewalRequest request,
            String actorSubjectId) {
        SoftwareLicenseRenewal renewal = renewalRepository.findWithDetailsById(renewalId)
                .orElseThrow(() -> new ResourceNotFoundException("License renewal not found: " + renewalId));

        if (renewal.getStatus() != RenewalRequestStatus.APPROVED) {
            throw new ResourceConflictException(
                    "RENEWAL_NOT_APPROVED",
                    "Only APPROVED license renewals can be completed.");
        }

        SoftwareLicense license = licenseRepository.findByIdForUpdate(renewal.getSoftwareLicense().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Software license not found"));

        int finalQty = request != null && request.finalizedQuantity() != null
                ? request.finalizedQuantity()
                : renewal.getRequestedQuantity();
        if (finalQty < license.getAllocatedQuantity()) {
            throw new ResourceConflictException(
                    "FINAL_QUANTITY_BELOW_ALLOCATED",
                    "Finalized seat quantity (" + finalQty
                            + ") cannot be less than currently allocated seats (" + license.getAllocatedQuantity() + ").");
        }

        LocalDate finalExpiration = request != null && request.finalizedExpirationDate() != null
                ? request.finalizedExpirationDate()
                : renewal.getProposedExpirationDate();
        BigDecimal finalCost = request != null && request.finalizedCost() != null
                ? request.finalizedCost()
                : renewal.getEstimatedCost();
        String contractRef = request != null ? request.renewalContractReference() : null;

        license.applyRenewal(finalQty, finalExpiration, finalCost, contractRef);
        licenseRepository.saveAndFlush(license);

        renewal.markCompleted(actorSubjectId, contractRef);
        SoftwareLicenseRenewal saved = renewalRepository.saveAndFlush(renewal);

        complianceService.recalculateForLicense(
                license.getId(),
                license.getSoftwareProduct() != null ? license.getSoftwareProduct().getId() : null,
                "License " + license.getLicenseCode() + " renewed via " + saved.getRenewalCode());

        auditPublisher.publish("SOFTWARE_LICENSE_RENEWAL", saved.getId(), "COMPLETE_LICENSE_RENEWAL",
                Map.of("renewalCode", saved.getRenewalCode(),
                        "licenseCode", license.getLicenseCode(),
                        "newQuantity", license.getPurchasedQuantity(),
                        "newExpirationDate", license.getExpirationDate() != null ? license.getExpirationDate().toString() : "PERPETUAL"));

        return SoftwareLicenseRenewalResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<SoftwareLicenseRenewalResponse> search(
            Long softwareLicenseId,
            RenewalRequestStatus status,
            Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        Specification<SoftwareLicenseRenewal> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (softwareLicenseId != null) {
                predicates.add(cb.equal(root.get("softwareLicense").get("id"), softwareLicenseId));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(renewalRepository.findAll(spec, validated).map(SoftwareLicenseRenewalResponse::from));
    }
}

