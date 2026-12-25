package com.asseterp.asset.software.application;

import com.asseterp.asset.asset.application.AssetService;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.department.application.DepartmentService;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.domain.Employee;
import com.asseterp.asset.employee.persistence.EmployeeRepository;
import com.asseterp.asset.software.api.dto.CreateLicenseAllocationRequest;
import com.asseterp.asset.software.api.dto.DeallocateLicenseRequest;
import com.asseterp.asset.software.api.dto.LicenseAllocationResponse;
import com.asseterp.asset.software.domain.AllocationTargetType;
import com.asseterp.asset.software.domain.InstallationStatus;
import com.asseterp.asset.software.domain.LicenseAllocation;
import com.asseterp.asset.software.domain.LicenseAllocationStatus;
import com.asseterp.asset.software.domain.LicensingModel;
import com.asseterp.asset.software.domain.SoftwareInstallation;
import com.asseterp.asset.software.domain.SoftwareLicense;
import com.asseterp.asset.software.domain.SoftwareLicenseStatus;
import com.asseterp.asset.software.domain.SoftwareLicenseType;
import com.asseterp.asset.software.persistence.LicenseAllocationRepository;
import com.asseterp.asset.software.persistence.SoftwareInstallationRepository;
import com.asseterp.asset.software.persistence.SoftwareLicenseRepository;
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
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LicenseAllocationService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "allocatedAt", "deallocatedAt", "status", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "allocatedAt").and(Sort.by(Sort.Direction.DESC, "id"));

    private final LicenseAllocationRepository allocationRepository;
    private final SoftwareLicenseRepository licenseRepository;
    private final EmployeeRepository employeeRepository;
    private final AssetRepository assetRepository;
    private final AssetAssignmentRepository assignmentRepository;
    private final DepartmentService departmentService;
    private final SoftwareInstallationRepository installationRepository;
    private final SoftwareComplianceService complianceService;
    private final AuditPublisher auditPublisher;

    public LicenseAllocationService(
            LicenseAllocationRepository allocationRepository,
            SoftwareLicenseRepository licenseRepository,
            EmployeeRepository employeeRepository,
            AssetRepository assetRepository,
            AssetAssignmentRepository assignmentRepository,
            DepartmentService departmentService,
            SoftwareInstallationRepository installationRepository,
            SoftwareComplianceService complianceService,
            AuditPublisher auditPublisher) {
        this.allocationRepository = allocationRepository;
        this.licenseRepository = licenseRepository;
        this.employeeRepository = employeeRepository;
        this.assetRepository = assetRepository;
        this.assignmentRepository = assignmentRepository;
        this.departmentService = departmentService;
        this.installationRepository = installationRepository;
        this.complianceService = complianceService;
        this.auditPublisher = auditPublisher;
    }

    @Transactional
    public LicenseAllocationResponse allocate(CreateLicenseAllocationRequest request, String actorSubjectId) {
        SoftwareLicense license = licenseRepository.findByIdForUpdate(request.softwareLicenseId())
                .orElseThrow(() -> new ResourceNotFoundException("Software license not found: " + request.softwareLicenseId()));

        SoftwareLicenseStatus effectiveStatus = license.getEffectiveStatus();
        if (effectiveStatus == SoftwareLicenseStatus.EXPIRED
                || effectiveStatus == SoftwareLicenseStatus.SUSPENDED
                || effectiveStatus == SoftwareLicenseStatus.RETIRED) {
            throw new ResourceConflictException(
                    "LICENSE_NOT_ALLOCATABLE",
                    "License with status " + effectiveStatus + " cannot be allocated.");
        }

        if (license.getAvailableQuantity() <= 0) {
            throw new ResourceConflictException(
                    "NO_AVAILABLE_SEATS",
                    "All " + license.getPurchasedQuantity() + " seats of license '" + license.getLicenseCode() + "' are already allocated.");
        }

        validateTargetMatchesLicenseModel(license, request.allocationTargetType());

        Employee employee = null;
        Asset asset = null;
        Department department = request.departmentId() != null
                ? departmentService.requireDepartment(request.departmentId())
                : null;

        if (request.allocationTargetType() == AllocationTargetType.EMPLOYEE) {
            if (request.employeeId() == null) {
                throw new BusinessRuleException(
                        "EMPLOYEE_REQUIRED",
                        HttpStatus.BAD_REQUEST,
                        "employeeId is required when allocationTargetType is EMPLOYEE.");
            }
            employee = employeeRepository.findWithDepartmentById(request.employeeId())
                    .orElseThrow(() -> new ResourceNotFoundException("Employee not found: " + request.employeeId()));
            if (!employee.isActive()) {
                throw new ResourceConflictException(
                        "EMPLOYEE_INACTIVE",
                        "Cannot allocate a license seat to an inactive employee.");
            }
            if (allocationRepository.existsBySoftwareLicenseIdAndEmployeeIdAndStatus(
                    license.getId(), employee.getId(), LicenseAllocationStatus.ACTIVE)) {
                throw new ResourceConflictException(
                        "DUPLICATE_LICENSE_ALLOCATION",
                        "Employee already holds an active seat allocation for this license.");
            }
            if (department == null) {
                department = employee.getDepartment();
            }
        } else {
            if (request.assetId() == null) {
                throw new BusinessRuleException(
                        "ASSET_REQUIRED",
                        HttpStatus.BAD_REQUEST,
                        "assetId is required when allocationTargetType is DEVICE.");
            }
            asset = assetRepository.findWithDetailsById(request.assetId())
                    .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + request.assetId()));
            if (asset.getStatus() == AssetStatus.DISPOSED || asset.getStatus() == AssetStatus.PENDING_DISPOSAL) {
                throw new ResourceConflictException(
                        "ASSET_NOT_ELIGIBLE",
                        "Cannot allocate software licenses to a disposed or pending-disposal hardware asset.");
            }
            if (allocationRepository.existsBySoftwareLicenseIdAndAssetIdAndStatus(
                    license.getId(), asset.getId(), LicenseAllocationStatus.ACTIVE)) {
                throw new ResourceConflictException(
                        "DUPLICATE_LICENSE_ALLOCATION",
                        "Hardware asset already holds an active seat allocation for this license.");
            }
            if (department == null) {
                AssetAssignment current = assignmentRepository
                        .findFirstByAssetIdAndStatusIn(
                                asset.getId(),
                                List.of(AssignmentStatus.PENDING_CONFIRMATION, AssignmentStatus.ACTIVE))
                        .orElse(null);
                if (current != null) {
                    department = current.getDepartment();
                }
            }
        }

        try {
            LicenseAllocation saved = allocationRepository.saveAndFlush(LicenseAllocation.allocate(
                    license,
                    request.allocationTargetType(),
                    employee,
                    asset,
                    department,
                    actorSubjectId,
                    request.notes()));
            license.incrementAllocated();
            licenseRepository.saveAndFlush(license);

            complianceService.recalculateForProduct(
                    license.getSoftwareProduct().getId(),
                    "Matched active license allocation #" + saved.getId());

            auditPublisher.publish("LICENSE_ALLOCATION", saved.getId(), "ALLOCATE_LICENSE",
                    Map.of("softwareLicenseId", license.getId(),
                            "targetType", request.allocationTargetType().name(),
                            "allocatedSeats", license.getAllocatedQuantity()));

            return LicenseAllocationResponse.from(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "DUPLICATE_LICENSE_ALLOCATION",
                    "Target already holds an active allocation for this software license.");
        }
    }

    @Transactional
    public LicenseAllocationResponse deallocate(Long allocationId, DeallocateLicenseRequest request, String actorSubjectId) {
        LicenseAllocation allocation = allocationRepository.findWithDetailsById(allocationId)
                .orElseThrow(() -> new ResourceNotFoundException("License allocation not found: " + allocationId));

        if (allocation.getStatus() != LicenseAllocationStatus.ACTIVE) {
            throw new ResourceConflictException(
                    "ALLOCATION_NOT_ACTIVE",
                    "Only ACTIVE license allocations can be deallocated.");
        }

        SoftwareLicense license = licenseRepository.findByIdForUpdate(allocation.getSoftwareLicense().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Software license not found"));

        allocation.deallocate(actorSubjectId, request.reason());
        LicenseAllocation saved = allocationRepository.saveAndFlush(allocation);

        license.decrementAllocated();
        licenseRepository.saveAndFlush(license);

        complianceService.recalculateAfterDeallocation(
                saved,
                "Seat allocation #" + saved.getId() + " deallocated");

        auditPublisher.publish("LICENSE_ALLOCATION", saved.getId(), "DEALLOCATE_LICENSE",
                Map.of("softwareLicenseId", license.getId(),
                        "reason", request.reason(),
                        "allocatedSeats", license.getAllocatedQuantity()));

        return LicenseAllocationResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<LicenseAllocationResponse> search(
            Long softwareLicenseId,
            Long employeeId,
            Long assetId,
            Long departmentId,
            LicenseAllocationStatus status,
            Pageable pageable,
            Authentication authentication) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String custodianSubject = AssetService.isCustodianOnly(authentication)
                ? SecuritySubjectUtils.requireSubject(authentication)
                : null;

        Specification<LicenseAllocation> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (softwareLicenseId != null) {
                predicates.add(cb.equal(root.get("softwareLicense").get("id"), softwareLicenseId));
            }
            if (employeeId != null) {
                predicates.add(cb.equal(root.get("employee").get("id"), employeeId));
            }
            if (assetId != null) {
                predicates.add(cb.equal(root.get("asset").get("id"), assetId));
            }
            if (departmentId != null) {
                predicates.add(cb.equal(root.get("department").get("id"), departmentId));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (custodianSubject != null) {
                var employeeMatch = cb.equal(root.get("employee").get("keycloakUserId"), custodianSubject);
                var sub = cq.subquery(Long.class);
                var assignRoot = sub.from(AssetAssignment.class);
                sub.select(assignRoot.get("asset").get("id"))
                        .where(
                                cb.equal(assignRoot.get("custodianSubjectId"), custodianSubject),
                                assignRoot.get("status").in(AssignmentStatus.ACTIVE, AssignmentStatus.PENDING_CONFIRMATION));
                predicates.add(cb.or(employeeMatch, root.get("asset").get("id").in(sub)));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(allocationRepository.findAll(spec, validated).map(LicenseAllocationResponse::from));
    }

    private void validateTargetMatchesLicenseModel(SoftwareLicense license, AllocationTargetType targetType) {
        if (license.getLicenseType() == SoftwareLicenseType.PER_USER && targetType != AllocationTargetType.EMPLOYEE) {
            throw new BusinessRuleException(
                    "TARGET_TYPE_MISMATCH",
                    HttpStatus.BAD_REQUEST,
                    "PER_USER licenses must be allocated to an EMPLOYEE.");
        }
        if (license.getLicenseType() == SoftwareLicenseType.PER_DEVICE && targetType != AllocationTargetType.DEVICE) {
            throw new BusinessRuleException(
                    "TARGET_TYPE_MISMATCH",
                    HttpStatus.BAD_REQUEST,
                    "PER_DEVICE licenses must be allocated to a DEVICE.");
        }
        if (license.getLicensingModel() == LicensingModel.DEVICE && targetType != AllocationTargetType.DEVICE) {
            throw new BusinessRuleException(
                    "LICENSING_MODEL_MISMATCH",
                    HttpStatus.BAD_REQUEST,
                    "Licenses with DEVICE model must be allocated to a DEVICE.");
        }
    }
}

