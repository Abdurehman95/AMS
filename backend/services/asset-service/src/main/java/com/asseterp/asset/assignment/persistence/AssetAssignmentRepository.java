package com.asseterp.asset.assignment.persistence;

import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AssetAssignmentRepository extends JpaRepository<AssetAssignment, Long> {

    @EntityGraph(attributePaths = {"asset", "department"})
    Optional<AssetAssignment> findWithDetailsById(Long id);

    @EntityGraph(attributePaths = {"asset", "department"})
    Optional<AssetAssignment> findFirstByAssetIdAndStatusIn(Long assetId, Collection<AssignmentStatus> statuses);

    @EntityGraph(attributePaths = {"asset", "department"})
    List<AssetAssignment> findByAssetIdInAndStatusIn(
            Collection<Long> assetIds, Collection<AssignmentStatus> statuses);

    boolean existsByAssetIdAndStatusIn(Long assetId, Collection<AssignmentStatus> statuses);

    boolean existsByDepartmentId(Long departmentId);

    boolean existsByCustodianSubjectId(String custodianSubjectId);

    long countByDepartmentId(Long departmentId);

    long countByDepartmentIdAndStatus(Long departmentId, AssignmentStatus status);

    long countByCustodianSubjectIdAndStatus(String custodianSubjectId, AssignmentStatus status);

    @Query("""
            SELECT COUNT(aa.id)
            FROM AssetAssignment aa
            WHERE aa.custodianSubjectId = :custodianSubjectId
              AND aa.status IN :statuses
              AND aa.asset.category.id = :categoryId
            """)
    long countByCustodianAndCategoryAndStatusIn(
            @Param("custodianSubjectId") String custodianSubjectId,
            @Param("categoryId") Long categoryId,
            @Param("statuses") Collection<AssignmentStatus> statuses);

    @EntityGraph(attributePaths = {"asset", "asset.category", "department"})
    List<AssetAssignment> findByCustodianSubjectIdAndStatusInOrderByAssignedAtDesc(
            String custodianSubjectId, Collection<AssignmentStatus> statuses);

    @Query("""
            SELECT aa.custodianSubjectId, aa.status, COUNT(aa.id)
            FROM AssetAssignment aa
            WHERE aa.custodianSubjectId IN :subjects
              AND aa.status IN :statuses
            GROUP BY aa.custodianSubjectId, aa.status
            """)
    List<Object[]> countByCustodianSubjectsAndStatuses(
            @Param("subjects") Collection<String> subjects,
            @Param("statuses") Collection<AssignmentStatus> statuses);

    @EntityGraph(attributePaths = {"asset", "department"})
    Page<AssetAssignment> findByAssetIdOrderByAssignedAtDesc(Long assetId, Pageable pageable);

    @EntityGraph(attributePaths = {"asset", "department"})
    List<AssetAssignment> findByCustodianSubjectIdAndStatusOrderByAssignedAtDesc(
            String custodianSubjectId, AssignmentStatus status);

    @EntityGraph(attributePaths = {"asset", "department"})
    @Query("""
            SELECT aa FROM AssetAssignment aa
            WHERE (:assetId IS NULL OR aa.asset.id = :assetId)
              AND (:departmentId IS NULL OR aa.department.id = :departmentId)
              AND (:custodianSubjectId IS NULL OR aa.custodianSubjectId = :custodianSubjectId)
              AND (:status IS NULL OR aa.status = :status)
            """)
    Page<AssetAssignment> search(
            @Param("assetId") Long assetId,
            @Param("departmentId") Long departmentId,
            @Param("custodianSubjectId") String custodianSubjectId,
            @Param("status") AssignmentStatus status,
            Pageable pageable);
}

