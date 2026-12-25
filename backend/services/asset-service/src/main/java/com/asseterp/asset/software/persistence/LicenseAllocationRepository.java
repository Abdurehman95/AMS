package com.asseterp.asset.software.persistence;

import com.asseterp.asset.software.domain.LicenseAllocation;
import com.asseterp.asset.software.domain.LicenseAllocationStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface LicenseAllocationRepository
        extends JpaRepository<LicenseAllocation, Long>, JpaSpecificationExecutor<LicenseAllocation> {

    boolean existsBySoftwareLicenseIdAndEmployeeIdAndStatus(
            Long softwareLicenseId, Long employeeId, LicenseAllocationStatus status);

    boolean existsBySoftwareLicenseIdAndAssetIdAndStatus(
            Long softwareLicenseId, Long assetId, LicenseAllocationStatus status);

    long countBySoftwareLicenseIdAndStatus(Long softwareLicenseId, LicenseAllocationStatus status);

    long countByStatus(LicenseAllocationStatus status);

    @EntityGraph(attributePaths = {"softwareLicense", "softwareLicense.softwareProduct", "employee", "asset", "department"})
    Optional<LicenseAllocation> findWithDetailsById(Long id);

    @Override
    @EntityGraph(attributePaths = {"softwareLicense", "softwareLicense.softwareProduct", "employee", "asset", "department"})
    Page<LicenseAllocation> findAll(Specification<LicenseAllocation> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"softwareLicense", "softwareLicense.softwareProduct", "employee", "asset", "department"})
    List<LicenseAllocation> findByStatus(LicenseAllocationStatus status);

    @EntityGraph(attributePaths = {"softwareLicense", "softwareLicense.softwareProduct", "employee", "asset", "department"})
    List<LicenseAllocation> findBySoftwareLicenseSoftwareProductIdAndStatus(
            Long softwareProductId, LicenseAllocationStatus status);
}

