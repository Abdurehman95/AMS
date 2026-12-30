package com.asseterp.asset.software.application;

import com.asseterp.asset.assetreturn.domain.AssetReturnStatus;
import com.asseterp.asset.assetreturn.persistence.AssetReturnRepository;
import com.asseterp.asset.config.IdentifierConfig;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.receiving.application.ReceivingService;
import com.asseterp.asset.receiving.domain.QualificationStatus;
import com.asseterp.asset.receiving.domain.ReceivedItem;
import com.asseterp.asset.software.api.dto.CreateSoftwareLicenseRequest;
import com.asseterp.asset.software.api.dto.SoftwareLicenseResponse;
import com.asseterp.asset.software.api.dto.SoftwareSummaryResponse;
import com.asseterp.asset.software.api.dto.UpdateSoftwareLicenseRequest;
import com.asseterp.asset.software.domain.InstallationComplianceStatus;
import com.asseterp.asset.software.domain.InstallationStatus;
import com.asseterp.asset.software.domain.LicenseAllocationStatus;
import com.asseterp.asset.software.domain.LicenseReservationStatus;
import com.asseterp.asset.software.domain.RenewalRequestStatus;
import com.asseterp.asset.software.domain.SoftwareLicense;
import com.asseterp.asset.software.domain.SoftwareLicenseStatus;
import com.asseterp.asset.software.domain.SoftwareLicenseType;
import com.asseterp.asset.software.domain.SoftwareProduct;
import com.asseterp.asset.software.persistence.LicenseAllocationRepository;
import com.asseterp.asset.software.persistence.LicenseSeatReservationRepository;
import com.asseterp.asset.software.persistence.SoftwareInstallationRepository;
import com.asseterp.asset.software.persistence.SoftwareLicenseRenewalRepository;
import com.asseterp.asset.software.persistence.SoftwareLicenseRepository;
import com.asseterp.asset.software.persistence.SoftwareProductRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import jakarta.persistence.criteria.Predicate;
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
public class SoftwareLicenseService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of(
            "id", "licenseCode", "licenseName", "expirationDate", "purchasedQuantity", "allocatedQuantity", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.ASC, "expirationDate").and(Sort.by(Sort.Direction.DESC, "id"));

    private final SoftwareLicenseRepository licenseRepository;
    private final SoftwareProductService productService;
    private final SoftwareProductRepository productRepository;
    private final LicenseAllocationRepository allocationRepository;
    private final SoftwareInstallationRepository installationRepository;
    private final SoftwareLicenseRenewalRepository renewalRepository;
    private final AssetReturnRepository assetReturnRepository;
    private final ReceivingService receivingService;
    private final SoftwareComplianceService complianceService;
    private final AuditPublisher auditPublisher;
    private final BusinessIdentifierGenerator identifierGenerator;
    private LicenseSeatReservationRepository reservationRepository;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setReservationRepository(LicenseSeatReservationRepository reservationRepository) {
        this.reservationRepository = reservationRepository;
    }

    public SoftwareLicenseService(
            SoftwareLicenseRepository licenseRepository,
            SoftwareProductService productService,
            SoftwareProductRepository productRepository,
            LicenseAllocationRepository allocationRepository,
            SoftwareInstallationRepository installationRepository,
            SoftwareLicenseRenewalRepository renewalRepository,
            AssetReturnRepository assetReturnRepository,
            ReceivingService receivingService,
            SoftwareComplianceService complianceService,
            AuditPublisher auditPublisher,
            BusinessIdentifierGenerator identifierGenerator) {
        this.licenseRepository = licenseRepository;
        this.productService = productService;
        this.productRepository = productRepository;
        this.allocationRepository = allocationRepository;
        this.installationRepository = installationRepository;
        this.renewalRepository = renewalRepository;
        this.assetReturnRepository = assetReturnRepository;
        this.receivingService = receivingService;
        this.complianceService = complianceService;
        this.auditPublisher = auditPublisher;
        this.identifierGenerator = identifierGenerator;
    }

    @Transactional
    public SoftwareLicenseResponse create(CreateSoftwareLicenseRequest request) {
        String code = identifierGenerator.nextId(
                IdentifierConfig.PREFIX_LICENSE, IdentifierConfig.SEQ_LICENSE);

        SoftwareProduct product = productService.requireProduct(request.softwareProductId());
        if (!product.isActive()) {
            throw new BusinessRuleException(
                    "SOFTWARE_PRODUCT_INACTIVE",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Software product '" + product.getProductCode() + "' is inactive.");
        }

        if (request.purchaseDate() != null
                && request.expirationDate() != null
                && request.expirationDate().isBefore(request.purchaseDate())) {
            throw new BusinessRuleException(
                    "INVALID_LICENSE_DATES",
                    HttpStatus.BAD_REQUEST,
                    "Expiration date cannot be earlier than purchase date.");
        }

        ReceivedItem receivedItem = null;
        if (request.receivedItemId() != null) {
            receivedItem = receivingService.requireReceivedItem(request.receivedItemId());
            if (receivedItem.getQualificationStatus() != QualificationStatus.SOFTWARE_LICENSE) {
                throw new ResourceConflictException(
                        "RECEIVED_ITEM_NOT_SOFTWARE_LICENSE",
                        "Only items qualified as SOFTWARE_LICENSE can be linked to a software license.");
            }
            if (licenseRepository.existsByReceivedItemId(receivedItem.getId())) {
                throw new ResourceConflictException(
                        "RECEIVED_ITEM_ALREADY_LINKED",
                        "This qualified software receiving item is already linked to a software license.");
            }
        }

        try {
            SoftwareLicense saved = licenseRepository.saveAndFlush(SoftwareLicense.create(
                    code,
                    product,
                    request.licenseName(),
                    request.vendor(),
                    request.licenseType(),
                    request.licensingModel(),
                    request.purchasedQuantity(),
                    request.purchaseDate(),
                    request.expirationDate(),
                    request.purchaseCost(),
                    request.contractReference(),
                    request.rawLicenseKey(),
                    receivedItem,
                    request.notes()));
            auditPublisher.publish("SOFTWARE_LICENSE", saved.getId(), "CREATE_SOFTWARE_LICENSE",
                    Map.of("licenseCode", saved.getLicenseCode(),
                            "productCode", product.getProductCode(),
                            "purchasedQuantity", saved.getPurchasedQuantity()));
            return SoftwareLicenseResponse.from(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "LICENSE_CODE_EXISTS",
                    "Software license code or receiving reference conflicts with an existing license.");
        }
    }

    @Transactional
    public SoftwareLicenseResponse update(Long id, UpdateSoftwareLicenseRequest request) {
        SoftwareLicense license = licenseRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Software license not found: " + id));

        int committed = license.getAllocatedQuantity() + license.getReservedQuantity();
        if (request.purchasedQuantity() != null
                && request.purchasedQuantity() < committed) {
            throw new ResourceConflictException(
                    "PURCHASED_BELOW_ALLOCATED",
                    "Purchased quantity (" + request.purchasedQuantity()
                            + ") cannot be reduced below committed seats (allocated=" + license.getAllocatedQuantity()
                            + ", reserved=" + license.getReservedQuantity() + ").");
        }

        if (request.expirationDate() != null
                && license.getExpirationDate() != null
                && request.expirationDate().isAfter(license.getExpirationDate())) {
            throw new BusinessRuleException(
                    "RENEWAL_REQUIRED_FOR_EXPIRY_EXTENSION",
                    HttpStatus.CONFLICT,
                    "Extending an entitlement expiration date requires an approved license renewal request.");
        }

        LocalDate nextPurchaseDate = request.purchaseDate() != null ? request.purchaseDate() : license.getPurchaseDate();
        LocalDate nextExpirationDate = request.expirationDate() != null ? request.expirationDate() : license.getExpirationDate();
        if (nextPurchaseDate != null && nextExpirationDate != null && nextExpirationDate.isBefore(nextPurchaseDate)) {
            throw new BusinessRuleException(
                    "INVALID_LICENSE_DATES",
                    HttpStatus.BAD_REQUEST,
                    "Expiration date cannot be earlier than purchase date.");
        }

        license.updateDetails(
                request.licenseName(),
                request.vendor(),
                request.licenseType(),
                request.licensingModel(),
                request.purchasedQuantity(),
                request.purchaseDate(),
                request.expirationDate(),
                request.purchaseCost(),
                request.contractReference(),
                request.rawLicenseKey(),
                request.status(),
                request.notes());
        SoftwareLicense saved = licenseRepository.saveAndFlush(license);
        complianceService.recalculateForLicense(
                saved.getId(),
                saved.getSoftwareProduct() != null ? saved.getSoftwareProduct().getId() : null,
                "License " + saved.getLicenseCode() + " updated (" + saved.getEffectiveStatus() + ")");
        auditPublisher.publish("SOFTWARE_LICENSE", saved.getId(), "UPDATE_SOFTWARE_LICENSE",
                Map.of("licenseCode", saved.getLicenseCode(), "status", saved.getEffectiveStatus().name()));
        return SoftwareLicenseResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<SoftwareLicenseResponse> search(
            Long softwareProductId,
            SoftwareLicenseType licenseType,
            SoftwareLicenseStatus status,
            String query,
            Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String cleanQuery = query != null && !query.isBlank() ? query.trim().toLowerCase(Locale.ROOT) : null;
        Specification<SoftwareLicense> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (softwareProductId != null) {
                predicates.add(cb.equal(root.get("softwareProduct").get("id"), softwareProductId));
            }
            if (licenseType != null) {
                predicates.add(cb.equal(root.get("licenseType"), licenseType));
            }
            if (status != null) {
                LocalDate today = LocalDate.now();
                if (status == SoftwareLicenseStatus.EXPIRED) {
                    predicates.add(cb.or(
                            cb.equal(root.get("status"), SoftwareLicenseStatus.EXPIRED),
                            cb.and(
                                    cb.isNotNull(root.get("expirationDate")),
                                    cb.lessThan(root.get("expirationDate"), today),
                                    root.get("status").in(SoftwareLicenseStatus.ACTIVE, SoftwareLicenseStatus.EXPIRING_SOON))));
                } else if (status == SoftwareLicenseStatus.EXPIRING_SOON) {
                    predicates.add(cb.and(
                            cb.isNotNull(root.get("expirationDate")),
                            cb.greaterThanOrEqualTo(root.get("expirationDate"), today),
                            cb.lessThanOrEqualTo(root.get("expirationDate"), today.plusDays(30)),
                            root.get("status").in(SoftwareLicenseStatus.ACTIVE, SoftwareLicenseStatus.EXPIRING_SOON)));
                } else {
                    predicates.add(cb.equal(root.get("status"), status));
                }
            }
            if (cleanQuery != null) {
                String pattern = "%" + cleanQuery + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("licenseName")), pattern),
                        cb.like(cb.lower(root.get("licenseCode")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("vendor"), "")), pattern),
                        cb.like(cb.lower(root.get("softwareProduct").get("name")), pattern)));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(licenseRepository.findAll(spec, validated).map(SoftwareLicenseResponse::from));
    }

    @Transactional(readOnly = true)
    public List<SoftwareLicenseResponse> findExpiring(int withinDays) {
        int clampedDays = Math.max(1, Math.min(withinDays, 365));
        LocalDate threshold = LocalDate.now().plusDays(clampedDays);
        return licenseRepository.findExpiringOnOrBefore(threshold).stream()
                .map(SoftwareLicenseResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public SoftwareLicenseResponse getById(Long id) {
        return SoftwareLicenseResponse.from(requireLicense(id));
    }

    @Transactional(readOnly = true)
    public SoftwareLicense requireLicense(Long id) {
        return licenseRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Software license not found: " + id));
    }

    @Transactional(readOnly = true)
    public SoftwareSummaryResponse getSummary() {
        List<SoftwareLicense> allLicenses = licenseRepository.findAll();
        long totalProducts = productRepository.count();
        long activeProducts = productRepository.count((root, cq, cb) -> cb.isTrue(root.get("active")));

        long active = 0;
        long expiringSoon = 0;
        long expired = 0;
        long perpetual = 0;
        long purchasedSeats = 0;
        long allocatedSeats = 0;
        long reservedSeats = 0;

        for (SoftwareLicense license : allLicenses) {
            SoftwareLicenseStatus effective = license.getEffectiveStatus();
            if (effective == SoftwareLicenseStatus.ACTIVE) {
                active++;
            } else if (effective == SoftwareLicenseStatus.EXPIRING_SOON) {
                expiringSoon++;
            } else if (effective == SoftwareLicenseStatus.EXPIRED) {
                expired++;
            }
            if (license.getLicenseType() == SoftwareLicenseType.PERPETUAL || license.getExpirationDate() == null) {
                perpetual++;
            }
            if (effective != SoftwareLicenseStatus.RETIRED) {
                purchasedSeats += license.getPurchasedQuantity();
                allocatedSeats += license.getAllocatedQuantity();
                reservedSeats += license.getReservedQuantity();
            }
        }

        long activeReservations = reservationRepository != null
                ? reservationRepository.countByStatus(LicenseReservationStatus.RESERVED)
                : reservedSeats;
        long expiredReservations = reservationRepository != null
                ? reservationRepository.countByStatus(LicenseReservationStatus.EXPIRED)
                : 0L;

        return new SoftwareSummaryResponse(
                totalProducts,
                activeProducts,
                allLicenses.size(),
                active,
                expiringSoon,
                expired,
                perpetual,
                purchasedSeats,
                allocatedSeats,
                reservedSeats,
                Math.max(0, purchasedSeats - allocatedSeats - reservedSeats),
                allocationRepository.countByStatus(LicenseAllocationStatus.ACTIVE),
                activeReservations,
                expiredReservations,
                installationRepository.countByStatus(InstallationStatus.INSTALLED),
                installationRepository.countByComplianceStatusAndStatus(
                        InstallationComplianceStatus.REVIEW_REQUIRED, InstallationStatus.INSTALLED),
                installationRepository.countByComplianceStatusAndStatus(
                        InstallationComplianceStatus.NON_COMPLIANT, InstallationStatus.INSTALLED),
                renewalRepository.countByStatus(RenewalRequestStatus.PENDING_APPROVAL),
                renewalRepository.countByStatus(RenewalRequestStatus.APPROVED),
                assetReturnRepository.countByStatus(AssetReturnStatus.PENDING_CONFIRMATION));
    }
}

