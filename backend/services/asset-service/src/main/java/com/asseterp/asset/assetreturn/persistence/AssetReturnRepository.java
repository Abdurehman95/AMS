package com.asseterp.asset.assetreturn.persistence;

import com.asseterp.asset.assetreturn.domain.AssetReturnRequest;
import com.asseterp.asset.assetreturn.domain.AssetReturnStatus;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AssetReturnRepository extends JpaRepository<AssetReturnRequest, Long> {

    @EntityGraph(attributePaths = {"assignment", "asset", "department"})
    Optional<AssetReturnRequest> findWithDetailsById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM AssetReturnRequest r WHERE r.id = :id")
    Optional<AssetReturnRequest> findByIdForUpdate(@Param("id") Long id);

    boolean existsByAssignmentIdAndStatus(Long assignmentId, AssetReturnStatus status);

    boolean existsByAssignmentIdAndStatusIn(Long assignmentId, Collection<AssetReturnStatus> statuses);

    Optional<AssetReturnRequest> findFirstByAssignmentIdAndStatusIn(
            Long assignmentId, Collection<AssetReturnStatus> statuses);

    long countByStatus(AssetReturnStatus status);

    @EntityGraph(attributePaths = {"assignment", "asset", "department"})
    @Query("""
            SELECT r FROM AssetReturnRequest r
            WHERE (:status IS NULL OR r.status = :status)
              AND (:departmentId IS NULL OR r.department.id = :departmentId)
              AND (:assetId IS NULL OR r.asset.id = :assetId)
              AND (:requester IS NULL
                   OR r.requestedBySubjectId = :requester
                   OR r.employeeSubjectId = :requester)
            """)
    Page<AssetReturnRequest> search(
            @Param("status") AssetReturnStatus status,
            @Param("departmentId") Long departmentId,
            @Param("assetId") Long assetId,
            @Param("requester") String requester,
            Pageable pageable);
}

