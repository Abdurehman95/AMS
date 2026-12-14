package com.asseterp.asset.receiving.persistence;

import com.asseterp.asset.receiving.domain.QualificationStatus;
import com.asseterp.asset.receiving.domain.ReceivedItem;
import com.asseterp.asset.receiving.domain.VerificationStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReceivedItemRepository extends JpaRepository<ReceivedItem, Long> {

    @EntityGraph(attributePaths = "receivingRecord")
    Optional<ReceivedItem> findWithRecordById(Long id);

    List<ReceivedItem> findByReceivingRecordIdOrderByIdAsc(Long receivingRecordId);

    @EntityGraph(attributePaths = "receivingRecord")
    @Query("""
            SELECT ri FROM ReceivedItem ri
            WHERE (:receivingRecordId IS NULL OR ri.receivingRecord.id = :receivingRecordId)
              AND (:verificationStatus IS NULL OR ri.verificationStatus = :verificationStatus)
              AND (:qualificationStatus IS NULL OR ri.qualificationStatus = :qualificationStatus)
              AND (:query IS NULL OR LOWER(ri.itemName) LIKE LOWER(CONCAT('%', :query, '%')))
            """)
    Page<ReceivedItem> search(
            @Param("receivingRecordId") Long receivingRecordId,
            @Param("verificationStatus") VerificationStatus verificationStatus,
            @Param("qualificationStatus") QualificationStatus qualificationStatus,
            @Param("query") String query,
            Pageable pageable);
}

