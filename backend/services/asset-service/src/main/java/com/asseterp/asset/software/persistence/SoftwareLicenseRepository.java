package com.asseterp.asset.software.persistence;

import com.asseterp.asset.software.domain.SoftwareLicense;
import com.asseterp.asset.software.domain.SoftwareLicenseStatus;
import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SoftwareLicenseRepository
        extends JpaRepository<SoftwareLicense, Long>, JpaSpecificationExecutor<SoftwareLicense> {

    boolean existsByLicenseCodeIgnoreCase(String licenseCode);

    boolean existsByReceivedItemId(Long receivedItemId);

    @EntityGraph(attributePaths = {"softwareProduct", "softwareProduct.category", "receivedItem"})
    Optional<SoftwareLicense> findWithDetailsById(Long id);

    @Override
    @EntityGraph(attributePaths = {"softwareProduct", "softwareProduct.category", "receivedItem"})
    Page<SoftwareLicense> findAll(Specification<SoftwareLicense> spec, Pageable pageable);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT l FROM SoftwareLicense l JOIN FETCH l.softwareProduct WHERE l.id = :id")
    Optional<SoftwareLicense> findByIdForUpdate(@Param("id") Long id);

    @EntityGraph(attributePaths = {"softwareProduct", "softwareProduct.category"})
    @Query("""
            SELECT l FROM SoftwareLicense l
            WHERE l.expirationDate IS NOT NULL
              AND l.expirationDate <= :thresholdDate
              AND l.status NOT IN ('RETIRED', 'SUSPENDED')
            ORDER BY l.expirationDate ASC, l.id ASC
            """)
    List<SoftwareLicense> findExpiringOnOrBefore(@Param("thresholdDate") LocalDate thresholdDate);

    @EntityGraph(attributePaths = {"softwareProduct"})
    List<SoftwareLicense> findAllByStatusNot(SoftwareLicenseStatus excludedStatus);
}

