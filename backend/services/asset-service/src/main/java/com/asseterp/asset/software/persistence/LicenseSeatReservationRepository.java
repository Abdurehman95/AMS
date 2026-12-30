package com.asseterp.asset.software.persistence;

import com.asseterp.asset.software.domain.LicenseReservationStatus;
import com.asseterp.asset.software.domain.LicenseSeatReservation;
import jakarta.persistence.LockModeType;
import java.time.Instant;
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

public interface LicenseSeatReservationRepository
        extends JpaRepository<LicenseSeatReservation, Long>, JpaSpecificationExecutor<LicenseSeatReservation> {

    @EntityGraph(attributePaths = {
            "softwareRequest", "softwareProduct", "softwareLicense",
            "employee", "asset", "department", "licenseAllocation"
    })
    Optional<LicenseSeatReservation> findWithDetailsById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT r FROM LicenseSeatReservation r
            JOIN FETCH r.softwareLicense
            JOIN FETCH r.softwareProduct
            LEFT JOIN FETCH r.softwareRequest
            LEFT JOIN FETCH r.employee
            LEFT JOIN FETCH r.asset
            LEFT JOIN FETCH r.department
            WHERE r.id = :id
            """)
    Optional<LicenseSeatReservation> findByIdForUpdate(@Param("id") Long id);

    @EntityGraph(attributePaths = {
            "softwareRequest", "softwareProduct", "softwareLicense",
            "employee", "asset", "department", "licenseAllocation"
    })
    Optional<LicenseSeatReservation> findFirstBySoftwareRequestIdOrderByIdDesc(Long softwareRequestId);

    @EntityGraph(attributePaths = {
            "softwareRequest", "softwareProduct", "softwareLicense",
            "employee", "asset", "department", "licenseAllocation"
    })
    Optional<LicenseSeatReservation> findFirstBySoftwareRequestIdAndStatus(
            Long softwareRequestId, LicenseReservationStatus status);

    @Override
    @EntityGraph(attributePaths = {
            "softwareRequest", "softwareProduct", "softwareLicense",
            "employee", "asset", "department", "licenseAllocation"
    })
    Page<LicenseSeatReservation> findAll(Specification<LicenseSeatReservation> spec, Pageable pageable);

    @Query("""
            SELECT r FROM LicenseSeatReservation r
            WHERE r.status = 'RESERVED'
              AND r.protectedDuringInstall = FALSE
              AND r.expiresAt <= :now
            ORDER BY r.expiresAt ASC, r.id ASC
            """)
    List<LicenseSeatReservation> findExpiredUnprotected(@Param("now") Instant now, Pageable pageable);

    long countByStatus(LicenseReservationStatus status);

    long countBySoftwareLicenseIdAndStatus(Long softwareLicenseId, LicenseReservationStatus status);
}

