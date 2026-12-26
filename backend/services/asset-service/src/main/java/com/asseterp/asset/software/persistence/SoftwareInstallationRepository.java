package com.asseterp.asset.software.persistence;

import com.asseterp.asset.software.domain.InstallationComplianceStatus;
import com.asseterp.asset.software.domain.InstallationStatus;
import com.asseterp.asset.software.domain.SoftwareInstallation;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface SoftwareInstallationRepository
        extends JpaRepository<SoftwareInstallation, Long>, JpaSpecificationExecutor<SoftwareInstallation> {

    boolean existsByAssetIdAndSoftwareProductIdAndStatus(
            Long assetId, Long softwareProductId, InstallationStatus status);

    long countByStatus(InstallationStatus status);

    long countByComplianceStatusAndStatus(InstallationComplianceStatus complianceStatus, InstallationStatus status);

    @EntityGraph(attributePaths = {"asset", "softwareProduct", "licenseAllocation", "licenseAllocation.softwareLicense"})
    Optional<SoftwareInstallation> findWithDetailsById(Long id);

    @EntityGraph(attributePaths = {"asset", "softwareProduct", "licenseAllocation", "licenseAllocation.softwareLicense"})
    Optional<SoftwareInstallation> findFirstByAssetIdAndSoftwareProductIdAndStatusOrderByIdDesc(
            Long assetId, Long softwareProductId, InstallationStatus status);

    @Override
    @EntityGraph(attributePaths = {"asset", "softwareProduct", "licenseAllocation", "licenseAllocation.softwareLicense"})
    Page<SoftwareInstallation> findAll(Specification<SoftwareInstallation> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"asset", "softwareProduct", "licenseAllocation", "licenseAllocation.softwareLicense"})
    List<SoftwareInstallation> findByLicenseAllocationIdAndStatus(Long licenseAllocationId, InstallationStatus status);

    @EntityGraph(attributePaths = {"asset", "softwareProduct", "licenseAllocation", "licenseAllocation.softwareLicense"})
    List<SoftwareInstallation> findBySoftwareProductIdAndStatus(Long softwareProductId, InstallationStatus status);

    @EntityGraph(attributePaths = {"asset", "softwareProduct", "licenseAllocation", "licenseAllocation.softwareLicense"})
    List<SoftwareInstallation> findByLicenseAllocationSoftwareLicenseIdAndStatus(Long softwareLicenseId, InstallationStatus status);

    @EntityGraph(attributePaths = {"asset", "softwareProduct", "licenseAllocation", "licenseAllocation.softwareLicense"})
    List<SoftwareInstallation> findByAssetIdAndStatus(Long assetId, InstallationStatus status);
}

