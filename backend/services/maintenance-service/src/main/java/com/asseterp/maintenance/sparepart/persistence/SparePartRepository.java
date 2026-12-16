package com.asseterp.maintenance.sparepart.persistence;

import com.asseterp.maintenance.sparepart.domain.SparePart;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SparePartRepository
        extends JpaRepository<SparePart, Long>, JpaSpecificationExecutor<SparePart> {

    boolean existsByPartCodeIgnoreCase(String partCode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT sp FROM SparePart sp WHERE sp.id = :id")
    Optional<SparePart> findByIdForUpdate(@Param("id") Long id);
}

