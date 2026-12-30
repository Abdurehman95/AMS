package com.asseterp.asset.transfer.persistence;

import com.asseterp.asset.transfer.domain.AssetTransferRequest;
import com.asseterp.asset.transfer.domain.TransferStatus;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AssetTransferRequestRepository extends JpaRepository<AssetTransferRequest, Long> {

    @EntityGraph(attributePaths = {"asset", "fromDepartment", "toDepartment"})
    Optional<AssetTransferRequest> findWithDetailsById(Long id);

    boolean existsByAssetIdAndStatusIn(Long assetId, Collection<TransferStatus> statuses);

    long countByStatusIn(Collection<TransferStatus> statuses);

    List<AssetTransferRequest> findByComplianceSyncStatusOrderByIdAsc(String complianceSyncStatus);

    boolean existsByFromDepartmentIdOrToDepartmentId(Long fromDepartmentId, Long toDepartmentId);

    boolean existsByFromCustodianSubjectIdOrToCustodianSubjectIdOrRequestedBySubjectId(
            String fromCustodianSubjectId,
            String toCustodianSubjectId,
            String requestedBySubjectId);

    @EntityGraph(attributePaths = {"asset", "fromDepartment", "toDepartment"})
    @Query("""
            SELECT tr FROM AssetTransferRequest tr
            WHERE (:assetId IS NULL OR tr.asset.id = :assetId)
              AND (:status IS NULL OR tr.status = :status)
              AND (:custodianSubject IS NULL
                   OR tr.requestedBySubjectId = :custodianSubject
                   OR tr.fromCustodianSubjectId = :custodianSubject
                   OR tr.toCustodianSubjectId = :custodianSubject)
            """)
    Page<AssetTransferRequest> search(
            @Param("assetId") Long assetId,
            @Param("status") TransferStatus status,
            @Param("custodianSubject") String custodianSubject,
            Pageable pageable);
}

