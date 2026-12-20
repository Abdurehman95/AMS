package com.asseterp.asset.software.persistence;

import com.asseterp.asset.software.domain.RenewalRequestStatus;
import com.asseterp.asset.software.domain.SoftwareLicenseRenewal;
import java.util.Collection;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface SoftwareLicenseRenewalRepository
        extends JpaRepository<SoftwareLicenseRenewal, Long>, JpaSpecificationExecutor<SoftwareLicenseRenewal> {

    boolean existsByRenewalCodeIgnoreCase(String renewalCode);

    boolean existsBySoftwareLicenseIdAndStatusIn(Long softwareLicenseId, Collection<RenewalRequestStatus> statuses);

    long countByStatus(RenewalRequestStatus status);

    @EntityGraph(attributePaths = {"softwareLicense", "softwareLicense.softwareProduct"})
    Optional<SoftwareLicenseRenewal> findWithDetailsById(Long id);

    @Override
    @EntityGraph(attributePaths = {"softwareLicense", "softwareLicense.softwareProduct"})
    Page<SoftwareLicenseRenewal> findAll(Specification<SoftwareLicenseRenewal> spec, Pageable pageable);
}

