package com.asseterp.asset.assignment.persistence;

import com.asseterp.asset.assignment.domain.AssignmentExceptionStatus;
import com.asseterp.asset.assignment.domain.AssignmentLimitException;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AssignmentLimitExceptionRepository extends JpaRepository<AssignmentLimitException, Long> {

    @EntityGraph(attributePaths = {"department", "assetCategory", "asset"})
    Optional<AssignmentLimitException> findWithDetailsById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @EntityGraph(attributePaths = {"department", "assetCategory", "asset"})
    @Query("SELECT e FROM AssignmentLimitException e WHERE e.id = :id")
    Optional<AssignmentLimitException> findByIdForUpdate(@Param("id") Long id);

    @EntityGraph(attributePaths = {"department", "assetCategory", "asset"})
    @Query("""
            SELECT e FROM AssignmentLimitException e
            WHERE (:status IS NULL OR e.status = :status)
              AND (:custodianSubjectId IS NULL OR e.custodianSubjectId = :custodianSubjectId)
              AND (:categoryId IS NULL OR e.assetCategory.id = :categoryId)
            ORDER BY e.createdAt DESC, e.id DESC
            """)
    Page<AssignmentLimitException> search(
            @Param("status") AssignmentExceptionStatus status,
            @Param("custodianSubjectId") String custodianSubjectId,
            @Param("categoryId") Long categoryId,
            Pageable pageable);

    @EntityGraph(attributePaths = {"department", "assetCategory", "asset"})
    List<AssignmentLimitException> findByCustodianSubjectIdAndAssetCategoryIdAndStatusOrderByDecidedAtDesc(
            String custodianSubjectId, Long categoryId, AssignmentExceptionStatus status);
}

