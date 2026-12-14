package com.asseterp.maintenance.sparepart.persistence;

import com.asseterp.maintenance.sparepart.domain.SparePart;
import com.asseterp.maintenance.sparepart.domain.SparePartStatus;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SparePartRepository extends JpaRepository<SparePart, Long> {

    boolean existsByPartCodeIgnoreCase(String partCode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT sp FROM SparePart sp WHERE sp.id = :id")
    Optional<SparePart> findByIdForUpdate(@Param("id") Long id);

    @Query("""
            SELECT sp FROM SparePart sp
            WHERE (:status IS NULL OR sp.status = :status)
              AND (:query IS NULL OR LOWER(sp.partName) LIKE LOWER(CONCAT('%', :query, '%'))
                   OR LOWER(sp.partCode) LIKE LOWER(CONCAT('%', :query, '%')))
            """)
    Page<SparePart> search(
            @Param("status") SparePartStatus status,
            @Param("query") String query,
            Pageable pageable);
}

