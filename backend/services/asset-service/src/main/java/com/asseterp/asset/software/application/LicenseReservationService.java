package com.asseterp.asset.software.application;

import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.config.IdentifierConfig;
import com.asseterp.asset.department.application.DepartmentService;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.domain.Employee;
import com.asseterp.asset.employee.persistence.EmployeeRepository;
import com.asseterp.asset.software.api.dto.LicenseAllocationResponse;
import com.asseterp.asset.software.api.dto.LicenseReservationDtos.ConvertLicenseReservationRequest;
import com.asseterp.asset.software.api.dto.LicenseReservationDtos.CreateLicenseReservationRequest;
import com.asseterp.asset.software.api.dto.LicenseReservationDtos.LicenseReservationResponse;
import com.asseterp.asset.software.domain.AllocationTargetType;
import com.asseterp.asset.software.domain.LicenseAllocation;
import com.asseterp.asset.software.domain.LicenseAllocationStatus;
import com.asseterp.asset.software.domain.LicenseReservationStatus;
import com.asseterp.asset.software.domain.LicenseSeatReservation;
import com.asseterp.asset.software.domain.LicensingModel;
import com.asseterp.asset.software.domain.SoftwareLicense;
import com.asseterp.asset.software.domain.SoftwareLicenseStatus;
import com.asseterp.asset.software.domain.SoftwareLicenseType;
import com.asseterp.asset.software.domain.SoftwareRequest;
import com.asseterp.asset.software.persistence.LicenseAllocationRepository;
import com.asseterp.asset.software.persistence.LicenseSeatReservationRepository;
import com.asseterp.asset.software.persistence.SoftwareLicenseRepository;
import com.asseterp.asset.software.persistence.SoftwareRequestRepository;
import com.asseterp.common.audit.AuditResult;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import jakarta.persistence.criteria.Predicate;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages license seat reservations using consistent lock ordering
 * (SoftwareLicense PESSIMISTIC_WRITE -> LicenseSeatReservation PESSIMISTIC_WRITE)
 * to guarantee concurrency safety and prevent over-allocation.
 */
@Service
public class LicenseReservationService {

    private static final Logger log = LoggerFactory.getLogger(LicenseReservationService.class);
    private static final Set<String> ALLOWED_SORT_FIELDS =
            Set.of("id", "reservationCode", "status", "reservedAt", "expiresAt", "createdAt");
    private static final Sort DEFAULT_SORT =
            Sort.by(Sort.Direction.DESC, "reservedAt").and(Sort.by(Sort.Direction.DESC, "id"));

    private final LicenseSeatReservationRepository reservationRepository;
    private final SoftwareLicenseRepository licenseRepository;
    private final LicenseAllocationRepository allocationRepository;
    private final SoftwareRequestRepository requestRepository;
    private final EmployeeRepository employeeRepository;
    private final AssetRepository assetRepository;
    private final DepartmentService departmentService;
    private final SoftwareComplianceService complianceService;
    private final BusinessIdentifierGenerator identifierGenerator;
    private final AuditPublisher auditPublisher;
    private final int defaultTtlHours;
    private final int installGraceHours;

    public LicenseReservationService(
            LicenseSeatReservationRepository reservationRepository,
            SoftwareLicenseRepository licenseRepository,
            LicenseAllocationRepository allocationRepository,
            SoftwareRequestRepository requestRepository,
            EmployeeRepository employeeRepository,
            AssetRepository assetRepository,
            DepartmentService departmentService,
            SoftwareComplianceService complianceService,
            BusinessIdentifierGenerator identifierGenerator,
            AuditPublisher auditPublisher,
            @Value("${asseterp.software.reservation.ttl-hours:72}") int defaultTtlHours,
            @Value("${asseterp.software.reservation.install-grace-hours:24}") int installGraceHours) {
        this.reservationRepository = reservationRepository;
        this.licenseRepository = licenseRepository;
        this.allocationRepository = allocationRepository;
        this.requestRepository = requestRepository;
        this.employeeRepository = employeeRepository;
        this.assetRepository = assetRepository;
        this.departmentService = departmentService;
        this.complianceService = complianceService;
        this.identifierGenerator = identifierGenerator;
        this.auditPublisher = auditPublisher;
        this.defaultTtlHours = Math.max(1, defaultTtlHours);
        this.installGraceHours = Math.max(1, installGraceHours);
    }

    @Transactional
    public LicenseReservationResponse reserve(CreateLicenseReservationRequest request, String actorSubjectId) {
        SoftwareRequest softwareRequest = request.softwareRequestId() != null
                ? requestRepository.findWithDetailsById(request.softwareRequestId())
                        .orElseThrow(() -> new ResourceNotFoundException(
                                "Software request not found: " + request.softwareRequestId()))
                : null;

        Employee employee = request.employeeId() != null
                ? employeeRepository.findWithDepartmentById(request.employeeId())
                        .orElseThrow(() -> new ResourceNotFoundException("Employee not found: " + request.employeeId()))
                : (softwareRequest != null && request.allocationTargetType() == AllocationTargetType.EMPLOYEE
                        ? softwareRequest.getEmployee()
                        : null);

        Asset asset = request.assetId() != null
                ? assetRepository.findWithDetailsById(request.assetId())
                        .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + request.assetId()))
                : (softwareRequest != null && request.allocationTargetType() == AllocationTargetType.DEVICE
                        ? softwareRequest.getAsset()
                        : null);

        Department department = request.departmentId() != null
                ? departmentService.requireDepartment(request.departmentId())
                : (softwareRequest != null ? softwareRequest.getDepartment()
                        : (employee != null ? employee.getDepartment() : null));

        int ttl = request.ttlHours() != null && request.ttlHours() > 0
                ? Math.min(request.ttlHours(), 720)
                : defaultTtlHours;

        LicenseSeatReservation saved = reserveInternal(
                softwareRequest,
                request.softwareLicenseId(),
                request.allocationTargetType(),
                employee,
                asset,
                department,
                actorSubjectId,
                Duration.ofHours(ttl),
                request.notes());
        return LicenseReservationResponse.from(saved);
    }

    /**
     * Automatically selects the earliest-expiring eligible license entitlement for the
     * software request (or validates the caller-specified entitlement) and reserves 1 seat atomically.
     * Returns Optional.empty() when no eligible seat is currently available (without throwing),
     * so review() can place the request in PENDING_LICENSE_AVAILABILITY.
     */
    @Transactional
    public Optional<LicenseSeatReservation> tryReserveForRequest(
            SoftwareRequest softwareRequest,
            Long requestedLicenseId,
            AllocationTargetType requestedTargetType,
            String actorSubjectId,
            String notes) {
        if (softwareRequest.getLicenseReservation() != null
                && softwareRequest.getLicenseReservation().isUsableNow(Instant.now())) {
            return Optional.of(softwareRequest.getLicenseReservation());
        }

        if (requestedLicenseId != null) {
            SoftwareLicense candidate = licenseRepository.findWithDetailsById(requestedLicenseId)
                    .orElseThrow(() -> new ResourceNotFoundException("Software license not found: " + requestedLicenseId));
            if (!candidate.getSoftwareProduct().getId().equals(softwareRequest.getSoftwareProduct().getId())) {
                throw new BusinessRuleException(
                        "LICENSE_PRODUCT_MISMATCH",
                        HttpStatus.BAD_REQUEST,
                        "Selected license belongs to a different software product than "
                                + softwareRequest.getSoftwareProduct().getProductCode() + ".");
            }
            AllocationTargetType targetType = requestedTargetType != null
                    ? requestedTargetType
                    : inferTargetType(candidate, softwareRequest);
            LicenseSeatReservation created = reserveInternal(
                    softwareRequest,
                    candidate.getId(),
                    targetType,
                    targetType == AllocationTargetType.EMPLOYEE ? softwareRequest.getEmployee() : null,
                    targetType == AllocationTargetType.DEVICE ? softwareRequest.getAsset() : null,
                    softwareRequest.getDepartment(),
                    actorSubjectId,
                    Duration.ofHours(defaultTtlHours),
                    notes);
            softwareRequest.attachReservation(created);
            return Optional.of(created);
        }

        List<SoftwareLicense> candidates = licenseRepository.findAllByStatusNot(SoftwareLicenseStatus.RETIRED).stream()
                .filter(l -> l.getSoftwareProduct().getId().equals(softwareRequest.getSoftwareProduct().getId()))
                .filter(l -> {
                    SoftwareLicenseStatus eff = l.getEffectiveStatus();
                    return eff == SoftwareLicenseStatus.ACTIVE || eff == SoftwareLicenseStatus.EXPIRING_SOON;
                })
                .filter(l -> isTargetCompatible(l, softwareRequest))
                .sorted(Comparator.comparing(
                        SoftwareLicense::getExpirationDate,
                        Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(SoftwareLicense::getId))
                .toList();

        for (SoftwareLicense candidate : candidates) {
            // Re-lock each candidate row before deciding availability (prevents TOCTOU races).
            SoftwareLicense locked = licenseRepository.findByIdForUpdate(candidate.getId()).orElse(null);
            if (locked == null || locked.getAvailableQuantity() <= 0) {
                continue;
            }
            SoftwareLicenseStatus eff = locked.getEffectiveStatus();
            if (eff != SoftwareLicenseStatus.ACTIVE && eff != SoftwareLicenseStatus.EXPIRING_SOON) {
                continue;
            }
            AllocationTargetType targetType = requestedTargetType != null
                    ? requestedTargetType
                    : inferTargetType(locked, softwareRequest);
            if (targetType == AllocationTargetType.EMPLOYEE && softwareRequest.getEmployee() == null) {
                continue;
            }
            if (targetType == AllocationTargetType.DEVICE && softwareRequest.getAsset() == null) {
                continue;
            }
            LicenseSeatReservation created = reserveWithLockedLicense(
                    locked,
                    softwareRequest,
                    targetType,
                    targetType == AllocationTargetType.EMPLOYEE ? softwareRequest.getEmployee() : null,
                    targetType == AllocationTargetType.DEVICE ? softwareRequest.getAsset() : null,
                    softwareRequest.getDepartment(),
                    actorSubjectId,
                    Duration.ofHours(defaultTtlHours),
                    notes);
            softwareRequest.attachReservation(created);
            return Optional.of(created);
        }

        auditPublisher.publishChange(
                "LICENSE_SEAT_RESERVATION",
                softwareRequest.getId(),
                softwareRequest.getRequestNumber(),
                "LICENSE_RESERVATION_FAILED",
                softwareRequest.getEmployee() != null ? softwareRequest.getEmployee().getEmployeeCode() : null,
                AuditResult.FAILED,
                "No eligible license seat available for " + softwareRequest.getSoftwareProduct().getProductCode(),
                Map.of(),
                Map.of("status", "UNAVAILABLE"),
                Map.of("productCode", softwareRequest.getSoftwareProduct().getProductCode(),
                        "assetTag", softwareRequest.getAsset().getAssetTag()));
        return Optional.empty();
    }

    @Transactional
    public LicenseSeatReservation reserveInternal(
            SoftwareRequest softwareRequest,
            Long softwareLicenseId,
            AllocationTargetType targetType,
            Employee employee,
            Asset asset,
            Department department,
            String actorSubjectId,
            Duration ttl,
            String notes) {
        SoftwareLicense license = licenseRepository.findByIdForUpdate(softwareLicenseId)
                .orElseThrow(() -> new ResourceNotFoundException("Software license not found: " + softwareLicenseId));
        return reserveWithLockedLicense(
                license, softwareRequest, targetType, employee, asset, department, actorSubjectId, ttl, notes);
    }

    private LicenseSeatReservation reserveWithLockedLicense(
            SoftwareLicense license,
            SoftwareRequest softwareRequest,
            AllocationTargetType targetType,
            Employee employee,
            Asset asset,
            Department department,
            String actorSubjectId,
            Duration ttl,
            String notes) {
        if (softwareRequest != null
                && !license.getSoftwareProduct().getId().equals(softwareRequest.getSoftwareProduct().getId())) {
            throw new BusinessRuleException(
                    "LICENSE_PRODUCT_MISMATCH",
                    HttpStatus.BAD_REQUEST,
                    "Selected license does not belong to software product " + softwareRequest.getSoftwareProduct().getProductCode() + ".");
        }

        SoftwareLicenseStatus eff = license.getEffectiveStatus();
        if (eff == SoftwareLicenseStatus.EXPIRED
                || eff == SoftwareLicenseStatus.SUSPENDED
                || eff == SoftwareLicenseStatus.RETIRED) {
            auditFailure(softwareRequest, license, "Entitlement status " + eff + " is not eligible for reservation.");
            throw new ResourceConflictException(
                    "LICENSE_NOT_RESERVABLE",
                    "License '" + license.getLicenseCode() + "' with status " + eff + " cannot be reserved.");
        }

        validateTargetCompatibility(license, targetType, employee, asset);

        if (softwareRequest != null && reservationRepository
                .findFirstBySoftwareRequestIdAndStatus(softwareRequest.getId(), LicenseReservationStatus.RESERVED)
                .isPresent()) {
            throw new ResourceConflictException(
                    "DUPLICATE_RESERVATION",
                    "Software request '" + softwareRequest.getRequestNumber() + "' already has an active seat reservation.");
        }

        if (license.getAvailableQuantity() <= 0) {
            auditFailure(softwareRequest, license, "No available seats remaining.");
            throw new ResourceConflictException(
                    "NO_AVAILABLE_SEATS",
                    "No available seats remaining on license '" + license.getLicenseCode()
                            + "' (purchased=" + license.getPurchasedQuantity()
                            + ", allocated=" + license.getAllocatedQuantity()
                            + ", reserved=" + license.getReservedQuantity() + ").");
        }

        Instant now = Instant.now();
        Instant expiresAt = now.plus(ttl != null && !ttl.isNegative() && !ttl.isZero()
                ? ttl
                : Duration.ofHours(defaultTtlHours));
        String code = identifierGenerator.nextId(
                IdentifierConfig.PREFIX_LICENSE_RESERVATION, IdentifierConfig.SEQ_LICENSE_RESERVATION);

        try {
            license.incrementReserved();
            licenseRepository.saveAndFlush(license);

            LicenseSeatReservation saved = reservationRepository.saveAndFlush(LicenseSeatReservation.reserve(
                    code,
                    softwareRequest,
                    license.getSoftwareProduct(),
                    license,
                    targetType,
                    employee,
                    asset,
                    department,
                    actorSubjectId,
                    now,
                    expiresAt,
                    notes));

            auditPublisher.publishChange(
                    "LICENSE_SEAT_RESERVATION",
                    saved.getId(),
                    saved.getReservationCode(),
                    "LICENSE_SEAT_RESERVED",
                    employee != null ? employee.getEmployeeCode() : null,
                    AuditResult.SUCCESS,
                    notes,
                    Map.of("reservedSeats", license.getReservedQuantity() - 1,
                            "availableSeats", license.getAvailableQuantity() + 1),
                    Map.of("status", saved.getStatus().name(),
                            "licenseCode", license.getLicenseCode(),
                            "reservedSeats", license.getReservedQuantity(),
                            "availableSeats", license.getAvailableQuantity(),
                            "expiresAt", expiresAt.toString()),
                    Map.of("productCode", license.getSoftwareProduct().getProductCode(),
                            "requestNumber", softwareRequest != null ? softwareRequest.getRequestNumber() : "",
                            "assetTag", asset != null ? asset.getAssetTag() : ""));
            return saved;
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "DUPLICATE_RESERVATION",
                    "A seat reservation already exists for this installation request.");
        }
    }

    @Transactional
    public LicenseAllocationResponse convertToAllocation(
            Long reservationId,
            ConvertLicenseReservationRequest request,
            String actorSubjectId) {
        LicenseSeatReservation snapshot = reservationRepository.findWithDetailsById(reservationId)
                .orElseThrow(() -> new ResourceNotFoundException("License reservation not found: " + reservationId));

        // Strict lock ordering: lock SoftwareLicense FIRST, then LicenseSeatReservation.
        SoftwareLicense license = licenseRepository.findByIdForUpdate(snapshot.getSoftwareLicense().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Software license not found"));
        LicenseSeatReservation reservation = reservationRepository.findByIdForUpdate(reservationId)
                .orElseThrow(() -> new ResourceNotFoundException("License reservation not found: " + reservationId));

        // Idempotent retry: already converted -> return existing allocation without double-charging.
        if (reservation.getStatus() == LicenseReservationStatus.ALLOCATED && reservation.getLicenseAllocation() != null) {
            LicenseAllocation existing = allocationRepository.findWithDetailsById(reservation.getLicenseAllocation().getId())
                    .orElse(reservation.getLicenseAllocation());
            return LicenseAllocationResponse.from(existing);
        }

        if (reservation.getStatus() != LicenseReservationStatus.RESERVED) {
            throw new ResourceConflictException(
                    "RESERVATION_NOT_ACTIVE",
                    "Reservation '" + reservation.getReservationCode() + "' cannot be converted in status "
                            + reservation.getStatus() + ".");
        }

        Instant now = Instant.now();
        if (!reservation.isUsableNow(now)) {
            expireLocked(reservation, license, "Reservation expired prior to allocation conversion.", now);
            throw new ResourceConflictException(
                    "RESERVATION_EXPIRED",
                    "Reservation '" + reservation.getReservationCode() + "' has expired and cannot be converted.");
        }

        SoftwareLicenseStatus eff = license.getEffectiveStatus();
        if (eff == SoftwareLicenseStatus.EXPIRED
                || eff == SoftwareLicenseStatus.SUSPENDED
                || eff == SoftwareLicenseStatus.RETIRED) {
            throw new ResourceConflictException(
                    "LICENSE_NOT_ALLOCATABLE",
                    "Entitlement '" + license.getLicenseCode() + "' has status " + eff + " and cannot be allocated.");
        }

        // Prevent duplicate active allocation for the same target on the same entitlement
        if (reservation.getAllocationTargetType() == AllocationTargetType.EMPLOYEE
                && reservation.getEmployee() != null
                && allocationRepository.existsBySoftwareLicenseIdAndEmployeeIdAndStatus(
                        license.getId(), reservation.getEmployee().getId(), LicenseAllocationStatus.ACTIVE)) {
            throw new ResourceConflictException(
                    "DUPLICATE_LICENSE_ALLOCATION",
                    "Employee already holds an active seat allocation for this license.");
        }
        if (reservation.getAllocationTargetType() == AllocationTargetType.DEVICE
                && reservation.getAsset() != null
                && allocationRepository.existsBySoftwareLicenseIdAndAssetIdAndStatus(
                        license.getId(), reservation.getAsset().getId(), LicenseAllocationStatus.ACTIVE)) {
            throw new ResourceConflictException(
                    "DUPLICATE_LICENSE_ALLOCATION",
                    "Hardware asset already holds an active seat allocation for this license.");
        }

        String allocationNotes = request != null && request.notes() != null && !request.notes().isBlank()
                ? request.notes().trim()
                : reservation.getSoftwareRequest() != null
                        ? "Converted from " + reservation.getReservationCode()
                                + " for " + reservation.getSoftwareRequest().getRequestNumber()
                        : "Converted from " + reservation.getReservationCode();

        LicenseAllocation allocation = LicenseAllocation.allocate(
                license,
                reservation.getAllocationTargetType(),
                reservation.getEmployee(),
                reservation.getAsset(),
                reservation.getDepartment(),
                actorSubjectId,
                allocationNotes);
        allocation.linkReservation(reservation);
        LicenseAllocation savedAllocation = allocationRepository.saveAndFlush(allocation);

        license.convertReservedToAllocated();
        licenseRepository.saveAndFlush(license);

        reservation.markAllocated(savedAllocation, now);
        reservationRepository.saveAndFlush(reservation);

        complianceService.recalculateForProduct(
                license.getSoftwareProduct().getId(),
                "Converted reservation " + reservation.getReservationCode() + " into allocation #" + savedAllocation.getId());

        auditPublisher.publishChange(
                "LICENSE_SEAT_RESERVATION",
                reservation.getId(),
                reservation.getReservationCode(),
                "LICENSE_RESERVATION_CONVERTED",
                reservation.getEmployee() != null ? reservation.getEmployee().getEmployeeCode() : null,
                AuditResult.SUCCESS,
                allocationNotes,
                Map.of("status", LicenseReservationStatus.RESERVED.name()),
                Map.of("status", LicenseReservationStatus.ALLOCATED.name(),
                        "allocationId", savedAllocation.getId(),
                        "licenseCode", license.getLicenseCode(),
                        "allocatedSeats", license.getAllocatedQuantity(),
                        "reservedSeats", license.getReservedQuantity(),
                        "availableSeats", license.getAvailableQuantity()),
                Map.of("requestNumber",
                        reservation.getSoftwareRequest() != null ? reservation.getSoftwareRequest().getRequestNumber() : ""));

        return LicenseAllocationResponse.from(savedAllocation);
    }

    @Transactional
    public LicenseReservationResponse release(Long reservationId, String reason, String actorSubjectId) {
        LicenseSeatReservation snapshot = reservationRepository.findWithDetailsById(reservationId)
                .orElseThrow(() -> new ResourceNotFoundException("License reservation not found: " + reservationId));

        SoftwareLicense license = licenseRepository.findByIdForUpdate(snapshot.getSoftwareLicense().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Software license not found"));
        LicenseSeatReservation reservation = reservationRepository.findByIdForUpdate(reservationId)
                .orElseThrow(() -> new ResourceNotFoundException("License reservation not found: " + reservationId));

        if (reservation.getStatus() == LicenseReservationStatus.RELEASED
                || reservation.getStatus() == LicenseReservationStatus.EXPIRED) {
            return LicenseReservationResponse.from(reservation);
        }
        if (reservation.getStatus() == LicenseReservationStatus.ALLOCATED) {
            throw new ResourceConflictException(
                    "RESERVATION_ALREADY_ALLOCATED",
                    "Cannot release reservation '" + reservation.getReservationCode()
                            + "' because it has already been converted into an active allocation.");
        }

        String prev = reservation.getStatus().name();
        reservation.release(reason, Instant.now());
        reservationRepository.saveAndFlush(reservation);

        license.decrementReserved();
        licenseRepository.saveAndFlush(license);

        auditPublisher.publishChange(
                "LICENSE_SEAT_RESERVATION",
                reservation.getId(),
                reservation.getReservationCode(),
                "LICENSE_RESERVATION_RELEASED",
                reservation.getEmployee() != null ? reservation.getEmployee().getEmployeeCode() : null,
                AuditResult.SUCCESS,
                reason,
                Map.of("status", prev),
                Map.of("status", LicenseReservationStatus.RELEASED.name(),
                        "licenseCode", license.getLicenseCode(),
                        "reservedSeats", license.getReservedQuantity(),
                        "availableSeats", license.getAvailableQuantity()),
                Map.of("actor", actorSubjectId,
                        "requestNumber",
                        reservation.getSoftwareRequest() != null ? reservation.getSoftwareRequest().getRequestNumber() : ""));

        return LicenseReservationResponse.from(reservation);
    }

    @Transactional
    public void protectDuringInstallation(Long reservationId) {
        LicenseSeatReservation reservation = reservationRepository.findByIdForUpdate(reservationId)
                .orElseThrow(() -> new ResourceNotFoundException("License reservation not found: " + reservationId));
        Instant now = Instant.now();
        if (!reservation.isUsableNow(now)) {
            throw new ResourceConflictException(
                    "RESERVATION_INVALID",
                    "License reservation '" + reservation.getReservationCode() + "' is no longer active or has expired.");
        }
        reservation.protectDuringInstall(now.plus(Duration.ofHours(installGraceHours)));
        reservationRepository.saveAndFlush(reservation);
    }

    @Transactional
    public void clearInstallationProtection(Long reservationId) {
        reservationRepository.findByIdForUpdate(reservationId).ifPresent(r -> {
            r.clearInstallProtection();
            reservationRepository.saveAndFlush(r);
        });
    }

    @Scheduled(
            fixedDelayString = "${asseterp.software.reservation.expire-poll-ms:60000}",
            initialDelayString = "${asseterp.software.reservation.expire-initial-delay-ms:30000}")
    @Transactional
    public int expireStaleReservations() {
        Instant now = Instant.now();
        List<LicenseSeatReservation> candidates =
                reservationRepository.findExpiredUnprotected(now, PageRequest.of(0, 100));
        int expiredCount = 0;
        for (LicenseSeatReservation candidate : candidates) {
            SoftwareLicense license = licenseRepository.findByIdForUpdate(candidate.getSoftwareLicense().getId())
                    .orElse(null);
            if (license == null) {
                continue;
            }
            LicenseSeatReservation locked = reservationRepository.findByIdForUpdate(candidate.getId()).orElse(null);
            if (locked == null
                    || locked.getStatus() != LicenseReservationStatus.RESERVED
                    || locked.isProtectedDuringInstall()
                    || locked.getExpiresAt().isAfter(now)) {
                continue;
            }
            expireLocked(locked, license, "Reservation validity period expired before installation started.", now);
            expiredCount++;
        }
        if (expiredCount > 0) {
            log.info("Expired {} stale software license seat reservation(s)", expiredCount);
        }
        return expiredCount;
    }

    private void expireLocked(
            LicenseSeatReservation reservation,
            SoftwareLicense license,
            String reason,
            Instant now) {
        reservation.expire(reason, now);
        reservationRepository.saveAndFlush(reservation);
        license.decrementReserved();
        licenseRepository.saveAndFlush(license);

        auditPublisher.publishChange(
                "LICENSE_SEAT_RESERVATION",
                reservation.getId(),
                reservation.getReservationCode(),
                "LICENSE_RESERVATION_EXPIRED",
                reservation.getEmployee() != null ? reservation.getEmployee().getEmployeeCode() : null,
                AuditResult.SUCCESS,
                reason,
                Map.of("status", LicenseReservationStatus.RESERVED.name()),
                Map.of("status", LicenseReservationStatus.EXPIRED.name(),
                        "licenseCode", license.getLicenseCode(),
                        "reservedSeats", license.getReservedQuantity(),
                        "availableSeats", license.getAvailableQuantity()),
                Map.of("requestNumber",
                        reservation.getSoftwareRequest() != null ? reservation.getSoftwareRequest().getRequestNumber() : ""));
    }

    @Transactional(readOnly = true)
    public PageResponse<LicenseReservationResponse> search(
            Long softwareLicenseId,
            Long softwareProductId,
            Long softwareRequestId,
            LicenseReservationStatus status,
            Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        Specification<LicenseSeatReservation> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (softwareLicenseId != null) {
                predicates.add(cb.equal(root.get("softwareLicense").get("id"), softwareLicenseId));
            }
            if (softwareProductId != null) {
                predicates.add(cb.equal(root.get("softwareProduct").get("id"), softwareProductId));
            }
            if (softwareRequestId != null) {
                predicates.add(cb.equal(root.get("softwareRequest").get("id"), softwareRequestId));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(reservationRepository.findAll(spec, validated).map(LicenseReservationResponse::from));
    }

    @Transactional(readOnly = true)
    public LicenseReservationResponse getById(Long id) {
        return LicenseReservationResponse.from(reservationRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("License reservation not found: " + id)));
    }

    @Transactional(readOnly = true)
    public LicenseReservationResponse getLatestForRequest(Long requestId) {
        return LicenseReservationResponse.from(reservationRepository
                .findFirstBySoftwareRequestIdOrderByIdDesc(requestId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No license reservation found for software request: " + requestId)));
    }

    private AllocationTargetType inferTargetType(SoftwareLicense license, SoftwareRequest req) {
        if (license.getLicenseType() == SoftwareLicenseType.PER_USER
                || license.getLicensingModel() == LicensingModel.NAMED_USER) {
            return AllocationTargetType.EMPLOYEE;
        }
        if (license.getLicenseType() == SoftwareLicenseType.PER_DEVICE
                || license.getLicensingModel() == LicensingModel.DEVICE) {
            return AllocationTargetType.DEVICE;
        }
        return req.getEmployee() != null ? AllocationTargetType.EMPLOYEE : AllocationTargetType.DEVICE;
    }

    private boolean isTargetCompatible(SoftwareLicense license, SoftwareRequest req) {
        AllocationTargetType inferred = inferTargetType(license, req);
        if (inferred == AllocationTargetType.EMPLOYEE) {
            return req.getEmployee() != null && req.getEmployee().isActive();
        }
        return req.getAsset() != null
                && req.getAsset().getStatus() != AssetStatus.DISPOSED
                && req.getAsset().getStatus() != AssetStatus.PENDING_DISPOSAL;
    }

    private void validateTargetCompatibility(
            SoftwareLicense license,
            AllocationTargetType targetType,
            Employee employee,
            Asset asset) {
        if (license.getLicenseType() == SoftwareLicenseType.PER_USER && targetType != AllocationTargetType.EMPLOYEE) {
            throw new BusinessRuleException(
                    "TARGET_TYPE_MISMATCH",
                    HttpStatus.BAD_REQUEST,
                    "PER_USER licenses must be reserved for an EMPLOYEE.");
        }
        if (license.getLicenseType() == SoftwareLicenseType.PER_DEVICE && targetType != AllocationTargetType.DEVICE) {
            throw new BusinessRuleException(
                    "TARGET_TYPE_MISMATCH",
                    HttpStatus.BAD_REQUEST,
                    "PER_DEVICE licenses must be reserved for a DEVICE.");
        }
        if (license.getLicensingModel() == LicensingModel.DEVICE && targetType != AllocationTargetType.DEVICE) {
            throw new BusinessRuleException(
                    "LICENSING_MODEL_MISMATCH",
                    HttpStatus.BAD_REQUEST,
                    "Licenses with DEVICE model must be reserved for a DEVICE.");
        }
        if (targetType == AllocationTargetType.EMPLOYEE) {
            if (employee == null) {
                throw new BusinessRuleException(
                        "EMPLOYEE_REQUIRED",
                        HttpStatus.BAD_REQUEST,
                        "An active employee is required for EMPLOYEE seat reservations.");
            }
            if (!employee.isActive()) {
                throw new ResourceConflictException(
                        "EMPLOYEE_INACTIVE",
                        "Cannot reserve a license seat for an inactive employee.");
            }
        } else {
            if (asset == null) {
                throw new BusinessRuleException(
                        "ASSET_REQUIRED",
                        HttpStatus.BAD_REQUEST,
                        "An eligible hardware asset is required for DEVICE seat reservations.");
            }
            if (asset.getStatus() == AssetStatus.DISPOSED || asset.getStatus() == AssetStatus.PENDING_DISPOSAL) {
                throw new ResourceConflictException(
                        "ASSET_NOT_ELIGIBLE",
                        "Cannot reserve a software license seat for a disposed or pending-disposal asset.");
            }
        }
    }

    private void auditFailure(SoftwareRequest req, SoftwareLicense license, String reason) {
        auditPublisher.publishChange(
                "LICENSE_SEAT_RESERVATION",
                req != null ? req.getId() : license.getId(),
                req != null ? req.getRequestNumber() : license.getLicenseCode(),
                "LICENSE_RESERVATION_FAILED",
                req != null && req.getEmployee() != null ? req.getEmployee().getEmployeeCode() : null,
                AuditResult.FAILED,
                reason,
                Map.of(),
                Map.of("licenseCode", license.getLicenseCode(),
                        "availableSeats", license.getAvailableQuantity()),
                Map.of("productCode", license.getSoftwareProduct().getProductCode()));
    }
}

