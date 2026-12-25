package com.asseterp.asset.software.application;

import com.asseterp.asset.asset.application.AssetService;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.software.api.dto.CreateSoftwareInstallationRequest;
import com.asseterp.asset.software.api.dto.ReconcileSoftwareInstallationRequest;
import com.asseterp.asset.software.api.dto.RemoveSoftwareInstallationRequest;
import com.asseterp.asset.software.api.dto.SoftwareInstallationResponse;
import com.asseterp.asset.software.domain.InstallationComplianceStatus;
import com.asseterp.asset.software.domain.InstallationStatus;
import com.asseterp.asset.software.domain.LicenseAllocation;
import com.asseterp.asset.software.domain.LicenseAllocationStatus;
import com.asseterp.asset.software.domain.SoftwareInstallation;
import com.asseterp.asset.software.domain.SoftwareProduct;
import com.asseterp.asset.software.persistence.LicenseAllocationRepository;
import com.asseterp.asset.software.persistence.SoftwareInstallationRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SoftwareInstallationService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "installationDate", "status", "complianceStatus", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "installationDate").and(Sort.by(Sort.Direction.DESC, "id"));

    private final SoftwareInstallationRepository installationRepository;
    private final AssetRepository assetRepository;
    private final SoftwareProductService productService;
    private final LicenseAllocationRepository allocationRepository;
    private final SoftwareComplianceService complianceService;
    private final AuditPublisher auditPublisher;

    public SoftwareInstallationService(
            SoftwareInstallationRepository installationRepository,
            AssetRepository assetRepository,
            SoftwareProductService productService,
            LicenseAllocationRepository allocationRepository,
            SoftwareComplianceService complianceService,
            AuditPublisher auditPublisher) {
        this.installationRepository = installationRepository;
        this.assetRepository = assetRepository;
        this.productService = productService;
        this.allocationRepository = allocationRepository;
        this.complianceService = complianceService;
        this.auditPublisher = auditPublisher;
    }

    @Transactional
    public SoftwareInstallationResponse recordInstallation(
            CreateSoftwareInstallationRequest request,
            String actorSubjectId) {
        Asset asset = assetRepository.findWithDetailsById(request.assetId())
                .orElseThrow(() -> new ResourceNotFoundException("Hardware asset not found: " + request.assetId()));
        if (asset.getStatus() == AssetStatus.DISPOSED || asset.getStatus() == AssetStatus.PENDING_DISPOSAL) {
            throw new ResourceConflictException(
                    "ASSET_NOT_ELIGIBLE",
                    "Cannot install software on a disposed or pending-disposal hardware asset.");
        }

        SoftwareProduct product = productService.requireProduct(request.softwareProductId());
        if (!product.isActive()) {
            throw new BusinessRuleException(
                    "SOFTWARE_PRODUCT_INACTIVE",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Software product '" + product.getProductCode() + "' is inactive.");
        }

        if (installationRepository.existsByAssetIdAndSoftwareProductIdAndStatus(
                asset.getId(), product.getId(), InstallationStatus.INSTALLED)) {
            throw new ResourceConflictException(
                    "SOFTWARE_ALREADY_INSTALLED",
                    "Software product is already marked as INSTALLED on hardware asset " + asset.getAssetTag() + ".");
        }

        LicenseAllocation allocation = null;
        if (request.licenseAllocationId() != null) {
            allocation = allocationRepository.findWithDetailsById(request.licenseAllocationId())
                    .orElseThrow(() -> new ResourceNotFoundException("License allocation not found: " + request.licenseAllocationId()));
            if (allocation.getStatus() != LicenseAllocationStatus.ACTIVE) {
                throw new ResourceConflictException(
                        "ALLOCATION_NOT_ACTIVE",
                        "Linked license allocation is no longer active.");
            }
            if (!allocation.getSoftwareLicense().getSoftwareProduct().getId().equals(product.getId())) {
                throw new BusinessRuleException(
                        "ALLOCATION_PRODUCT_MISMATCH",
                        HttpStatus.BAD_REQUEST,
                        "Linked license allocation does not belong to software product " + product.getProductCode() + ".");
            }
        }

        SoftwareComplianceService.EvaluationResult eval =
                complianceService.evaluate(asset, product, allocation);

        SoftwareInstallation installation = SoftwareInstallation.install(
                asset,
                product,
                eval.matchedAllocation(),
                request.installedVersion(),
                request.installationDate(),
                request.installedBy() != null && !request.installedBy().isBlank() ? request.installedBy() : actorSubjectId,
                request.notes());
        installation.applyComplianceEvaluation(eval.matchedAllocation(), eval.status(), eval.reason());
        SoftwareInstallation saved = installationRepository.saveAndFlush(installation);

        auditPublisher.publish("SOFTWARE_INSTALLATION", saved.getId(), "RECORD_SOFTWARE_INSTALLATION",
                Map.of("assetTag", asset.getAssetTag(),
                        "productCode", product.getProductCode(),
                        "complianceStatus", saved.getComplianceStatus().name()));

        return SoftwareInstallationResponse.from(saved);
    }

    @Transactional
    public SoftwareInstallationResponse reconcileInstallation(
            Long installationId,
            ReconcileSoftwareInstallationRequest request,
            String actorSubjectId) {
        SoftwareInstallation installation = installationRepository.findWithDetailsById(installationId)
                .orElseThrow(() -> new ResourceNotFoundException("Software installation not found: " + installationId));
        if (installation.getStatus() != InstallationStatus.INSTALLED) {
            throw new ResourceConflictException(
                    "INSTALLATION_NOT_ACTIVE",
                    "Only INSTALLED software records can be reconciled.");
        }

        LicenseAllocation preferred = installation.getLicenseAllocation();
        if (request != null && request.licenseAllocationId() != null) {
            preferred = allocationRepository.findWithDetailsById(request.licenseAllocationId())
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "License allocation not found: " + request.licenseAllocationId()));
        }

        SoftwareComplianceService.EvaluationResult eval = complianceService.evaluate(
                installation.getAsset(), installation.getSoftwareProduct(), preferred);
        String note = eval.reason() != null
                ? eval.reason()
                : (request != null && request.notes() != null && !request.notes().isBlank()
                        ? request.notes().trim()
                        : null);
        installation.applyComplianceEvaluation(eval.matchedAllocation(), eval.status(), note);
        SoftwareInstallation saved = installationRepository.saveAndFlush(installation);

        auditPublisher.publish("SOFTWARE_INSTALLATION", saved.getId(), "RECONCILE_SOFTWARE_INSTALLATION",
                Map.of("assetTag", saved.getAsset().getAssetTag(),
                        "productCode", saved.getSoftwareProduct().getProductCode(),
                        "complianceStatus", saved.getComplianceStatus().name(),
                        "reconciledBy", actorSubjectId));

        return SoftwareInstallationResponse.from(saved);
    }

    @Transactional
    public SoftwareInstallationResponse removeInstallation(
            Long installationId,
            RemoveSoftwareInstallationRequest request,
            String actorSubjectId) {
        SoftwareInstallation installation = installationRepository.findWithDetailsById(installationId)
                .orElseThrow(() -> new ResourceNotFoundException("Software installation not found: " + installationId));
        if (installation.getStatus() != InstallationStatus.INSTALLED) {
            throw new ResourceConflictException(
                    "INSTALLATION_ALREADY_REMOVED",
                    "Software installation is already marked as REMOVED.");
        }

        installation.remove(actorSubjectId, request != null ? request.notes() : null);
        SoftwareInstallation saved = installationRepository.saveAndFlush(installation);

        auditPublisher.publish("SOFTWARE_INSTALLATION", saved.getId(), "REMOVE_SOFTWARE_INSTALLATION",
                Map.of("assetTag", saved.getAsset().getAssetTag(),
                        "productCode", saved.getSoftwareProduct().getProductCode()));

        return SoftwareInstallationResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<SoftwareInstallationResponse> search(
            Long assetId,
            Long softwareProductId,
            InstallationStatus status,
            InstallationComplianceStatus complianceStatus,
            Pageable pageable,
            Authentication authentication) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String custodianSubject = AssetService.isCustodianOnly(authentication)
                ? SecuritySubjectUtils.requireSubject(authentication)
                : null;

        Specification<SoftwareInstallation> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (assetId != null) {
                predicates.add(cb.equal(root.get("asset").get("id"), assetId));
            }
            if (softwareProductId != null) {
                predicates.add(cb.equal(root.get("softwareProduct").get("id"), softwareProductId));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (complianceStatus != null) {
                predicates.add(cb.equal(root.get("complianceStatus"), complianceStatus));
            }
            if (custodianSubject != null) {
                var sub = cq.subquery(Long.class);
                var assignRoot = sub.from(AssetAssignment.class);
                sub.select(assignRoot.get("asset").get("id"))
                        .where(
                                cb.equal(assignRoot.get("custodianSubjectId"), custodianSubject),
                                assignRoot.get("status").in(AssignmentStatus.ACTIVE, AssignmentStatus.PENDING_CONFIRMATION));
                predicates.add(root.get("asset").get("id").in(sub));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(installationRepository.findAll(spec, validated).map(SoftwareInstallationResponse::from));
    }
}

