package com.asseterp.asset.software.persistence;

import com.asseterp.asset.software.domain.SoftwareRequest;
import com.asseterp.asset.software.domain.SoftwareRequestStatus;
import java.util.Collection;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface SoftwareRequestRepository
        extends JpaRepository<SoftwareRequest, Long>, JpaSpecificationExecutor<SoftwareRequest> {

    @EntityGraph(attributePaths = {
            "softwareProduct", "asset", "employee", "department",
            "softwareInstallation", "licenseAllocation", "licenseAllocation.softwareLicense",
            "licenseReservation", "licenseReservation.softwareLicense"
    })
    Optional<SoftwareRequest> findWithDetailsById(Long id);

    @Override
    @EntityGraph(attributePaths = {
            "softwareProduct", "asset", "employee", "department",
            "softwareInstallation", "licenseAllocation", "licenseAllocation.softwareLicense",
            "licenseReservation", "licenseReservation.softwareLicense"
    })
    Page<SoftwareRequest> findAll(Specification<SoftwareRequest> spec, Pageable pageable);

    boolean existsByAssetIdAndSoftwareProductIdAndStatusNotIn(
            Long assetId, Long softwareProductId, Collection<SoftwareRequestStatus> closedStatuses);

    long countByStatusNotIn(Collection<SoftwareRequestStatus> closedStatuses);
}
