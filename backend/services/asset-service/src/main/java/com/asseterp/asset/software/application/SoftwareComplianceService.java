package com.asseterp.asset.software.application;

import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.software.domain.AllocationTargetType;
import com.asseterp.asset.software.domain.InstallationComplianceStatus;
import com.asseterp.asset.software.domain.InstallationStatus;
import com.asseterp.asset.software.domain.LicenseAllocation;
import com.asseterp.asset.software.domain.LicenseAllocationStatus;
import com.asseterp.asset.software.domain.SoftwareInstallation;
import com.asseterp.asset.software.domain.SoftwareLicense;
import com.asseterp.asset.software.domain.SoftwareLicenseStatus;
import com.asseterp.asset.software.domain.SoftwareProduct;
import com.asseterp.asset.software.persistence.LicenseAllocationRepository;
import com.asseterp.asset.software.persistence.SoftwareInstallationRepository;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Evaluates and recalculates software installation compliance against actual
 * license allocations, target user/device scope, entitlement validity, and seat capacity.
 */
@Service
public class SoftwareComplianceService {

    private static final List<AssignmentStatus> ACTIVE_CUSTODY_STATUSES =
            List.of(AssignmentStatus.ACTIVE, AssignmentStatus.PENDING_CONFIRMATION);

    private final SoftwareInstallationRepository installationRepository;
    private final LicenseAllocationRepository allocationRepository;
    private final AssetAssignmentRepository assignmentRepository;

    public SoftwareComplianceService(
            SoftwareInstallationRepository installationRepository,
            LicenseAllocationRepository allocationRepository,
            AssetAssignmentRepository assignmentRepository) {
        this.installationRepository = installationRepository;
        this.allocationRepository = allocationRepository;
        this.assignmentRepository = assignmentRepository;
    }

    public record EvaluationResult(
            LicenseAllocation matchedAllocation,
            InstallationComplianceStatus status,
            String reason
    ) {
    }

    @Transactional(readOnly = true)
    public EvaluationResult evaluate(
            Asset asset,
            SoftwareProduct product,
            LicenseAllocation preferredAllocation) {
        if (!product.isLicenseRequired()) {
            return new EvaluationResult(null, InstallationComplianceStatus.COMPLIANT, null);
        }

        String custodianSubject = resolveActiveCustodianSubject(asset.getId());

        // 1. Validate explicitly linked/preferred allocation if provided
        if (preferredAllocation != null
                && preferredAllocation.getStatus() == LicenseAllocationStatus.ACTIVE
                && preferredAllocation.getSoftwareLicense().getSoftwareProduct().getId().equals(product.getId())) {
            if (matchesScope(preferredAllocation, asset, custodianSubject)) {
                InstallationComplianceStatus status = evaluateLicenseEntitlement(preferredAllocation.getSoftwareLicense());
                String reason = status == InstallationComplianceStatus.NON_COMPLIANT
                        ? buildNonCompliantReason(preferredAllocation.getSoftwareLicense())
                        : null;
                return new EvaluationResult(preferredAllocation, status, reason);
            }
            // Explicit allocation does not match the target asset/custodian scope
            return new EvaluationResult(
                    null,
                    InstallationComplianceStatus.REVIEW_REQUIRED,
                    "Selected allocation #" + preferredAllocation.getId()
                            + " does not match target asset " + asset.getAssetTag() + " or its active custodian.");
        }

        // 2. Auto-match active allocations for this software product matching this asset or its active custodian
        List<LicenseAllocation> candidates = allocationRepository
                .findBySoftwareLicenseSoftwareProductIdAndStatus(product.getId(), LicenseAllocationStatus.ACTIVE);

        LicenseAllocation nonCompliantMatch = null;
        for (LicenseAllocation candidate : candidates) {
            if (!matchesScope(candidate, asset, custodianSubject)) {
                continue;
            }
            InstallationComplianceStatus candidateStatus = evaluateLicenseEntitlement(candidate.getSoftwareLicense());
            if (candidateStatus == InstallationComplianceStatus.COMPLIANT) {
                return new EvaluationResult(candidate, InstallationComplianceStatus.COMPLIANT, null);
            }
            if (nonCompliantMatch == null) {
                nonCompliantMatch = candidate;
            }
        }

        if (nonCompliantMatch != null) {
            return new EvaluationResult(
                    nonCompliantMatch,
                    InstallationComplianceStatus.NON_COMPLIANT,
                    buildNonCompliantReason(nonCompliantMatch.getSoftwareLicense()));
        }

        return new EvaluationResult(
                null,
                InstallationComplianceStatus.REVIEW_REQUIRED,
                "No active license seat allocated to asset " + asset.getAssetTag()
                        + (custodianSubject != null ? " or its current custodian." : " (unassigned)."));
    }

    @Transactional
    public void recalculateForAsset(Long assetId, String reasonNote) {
        List<SoftwareInstallation> installs = installationRepository
                .findByAssetIdAndStatus(assetId, InstallationStatus.INSTALLED);
        recalculateList(installs, reasonNote);
    }

    @Transactional
    public void recalculateForProduct(Long softwareProductId, String reasonNote) {
        List<SoftwareInstallation> installs = installationRepository
                .findBySoftwareProductIdAndStatus(softwareProductId, InstallationStatus.INSTALLED);
        recalculateList(installs, reasonNote);
    }

    @Transactional
    public void recalculateForLicense(Long softwareLicenseId, Long softwareProductId, String reasonNote) {
        Set<Long> seen = new LinkedHashSet<>();
        List<SoftwareInstallation> linked = installationRepository
                .findByLicenseAllocationSoftwareLicenseIdAndStatus(softwareLicenseId, InstallationStatus.INSTALLED);
        for (SoftwareInstallation inst : linked) {
            if (seen.add(inst.getId())) {
                applyEvaluation(inst, inst.getLicenseAllocation(), reasonNote);
            }
        }
        if (softwareProductId != null) {
            List<SoftwareInstallation> byProduct = installationRepository
                    .findBySoftwareProductIdAndStatus(softwareProductId, InstallationStatus.INSTALLED);
            for (SoftwareInstallation inst : byProduct) {
                if (seen.add(inst.getId())) {
                    applyEvaluation(inst, inst.getLicenseAllocation(), reasonNote);
                }
            }
        }
    }

    @Transactional
    public void recalculateAfterDeallocation(LicenseAllocation deallocated, String reasonNote) {
        Set<Long> seen = new LinkedHashSet<>();
        List<SoftwareInstallation> linked = installationRepository
                .findByLicenseAllocationIdAndStatus(deallocated.getId(), InstallationStatus.INSTALLED);
        for (SoftwareInstallation inst : linked) {
            if (seen.add(inst.getId())) {
                applyEvaluation(inst, null, reasonNote);
            }
        }
        Long productId = deallocated.getSoftwareLicense().getSoftwareProduct().getId();
        List<SoftwareInstallation> byProduct = installationRepository
                .findBySoftwareProductIdAndStatus(productId, InstallationStatus.INSTALLED);
        for (SoftwareInstallation inst : byProduct) {
            if (seen.add(inst.getId()) && matchesScope(deallocated, inst.getAsset(), resolveActiveCustodianSubject(inst.getAsset().getId()))) {
                applyEvaluation(inst, inst.getLicenseAllocation(), reasonNote);
            }
        }
    }

    private void recalculateList(List<SoftwareInstallation> installs, String reasonNote) {
        for (SoftwareInstallation inst : installs) {
            applyEvaluation(inst, inst.getLicenseAllocation(), reasonNote);
        }
    }

    private void applyEvaluation(SoftwareInstallation inst, LicenseAllocation currentLink, String reasonNote) {
        InstallationComplianceStatus prevStatus = inst.getComplianceStatus();
        Long prevAllocId = inst.getLicenseAllocation() != null ? inst.getLicenseAllocation().getId() : null;

        EvaluationResult eval = evaluate(inst.getAsset(), inst.getSoftwareProduct(), currentLink);
        Long nextAllocId = eval.matchedAllocation() != null ? eval.matchedAllocation().getId() : null;

        boolean changed = prevStatus != eval.status()
                || (prevAllocId == null ? nextAllocId != null : !prevAllocId.equals(nextAllocId));
        if (changed) {
            String note = eval.reason() != null ? eval.reason() : reasonNote;
            inst.applyComplianceEvaluation(eval.matchedAllocation(), eval.status(), note);
            installationRepository.saveAndFlush(inst);
        }
    }

    private String resolveActiveCustodianSubject(Long assetId) {
        return assignmentRepository
                .findFirstByAssetIdAndStatusIn(assetId, ACTIVE_CUSTODY_STATUSES)
                .map(AssetAssignment::getCustodianSubjectId)
                .orElse(null);
    }

    private boolean matchesScope(LicenseAllocation allocation, Asset asset, String custodianSubject) {
        if (allocation.getAllocationTargetType() == AllocationTargetType.DEVICE) {
            return allocation.getAsset() != null && allocation.getAsset().getId().equals(asset.getId());
        }
        return custodianSubject != null
                && allocation.getEmployee() != null
                && custodianSubject.equals(allocation.getEmployee().getKeycloakUserId());
    }

    private InstallationComplianceStatus evaluateLicenseEntitlement(SoftwareLicense license) {
        SoftwareLicenseStatus effective = license.getEffectiveStatus();
        if (effective == SoftwareLicenseStatus.EXPIRED
                || effective == SoftwareLicenseStatus.SUSPENDED
                || effective == SoftwareLicenseStatus.RETIRED) {
            return InstallationComplianceStatus.NON_COMPLIANT;
        }
        if (license.getAllocatedQuantity() > license.getPurchasedQuantity()) {
            return InstallationComplianceStatus.NON_COMPLIANT;
        }
        if (effective == SoftwareLicenseStatus.ACTIVE || effective == SoftwareLicenseStatus.EXPIRING_SOON) {
            return InstallationComplianceStatus.COMPLIANT;
        }
        return InstallationComplianceStatus.REVIEW_REQUIRED;
    }

    private String buildNonCompliantReason(SoftwareLicense license) {
        SoftwareLicenseStatus effective = license.getEffectiveStatus();
        if (effective == SoftwareLicenseStatus.EXPIRED) {
            return "Linked license " + license.getLicenseCode() + " is EXPIRED";
        }
        if (effective == SoftwareLicenseStatus.SUSPENDED || effective == SoftwareLicenseStatus.RETIRED) {
            return "Linked license " + license.getLicenseCode() + " is " + effective;
        }
        if (license.getAllocatedQuantity() > license.getPurchasedQuantity()) {
            return "License " + license.getLicenseCode() + " exceeds purchased seat capacity";
        }
        return "License " + license.getLicenseCode() + " entitlement invalid";
    }
}

