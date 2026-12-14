package com.asseterp.asset.receiving.persistence;

import com.asseterp.asset.receiving.domain.ReceivingRecord;
import com.asseterp.asset.receiving.domain.ReceivingType;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReceivingRecordRepository extends JpaRepository<ReceivingRecord, Long> {

    Optional<ReceivingRecord> findByReceivingReferenceIgnoreCase(String receivingReference);

    boolean existsByReceivingReferenceIgnoreCase(String receivingReference);

    @Query("""
            SELECT r FROM ReceivingRecord r
            WHERE (:receivingType IS NULL OR r.receivingType = :receivingType)
              AND (:query IS NULL OR LOWER(r.receivingReference) LIKE LOWER(CONCAT('%', :query, '%'))
                   OR LOWER(COALESCE(r.sourceName, '')) LIKE LOWER(CONCAT('%', :query, '%')))
            """)
    Page<ReceivingRecord> search(
            @Param("receivingType") ReceivingType receivingType,
            @Param("query") String query,
            Pageable pageable);
}

