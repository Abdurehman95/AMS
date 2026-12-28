package com.asseterp.asset.disposal.persistence;

import com.asseterp.asset.disposal.domain.AssetDisposalRequest;
import com.asseterp.asset.disposal.domain.DisposalRequestStatus;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AssetDisposalRequestRepository extends JpaRepository<AssetDisposalRequest, Long> {

    @EntityGraph(attributePaths = "asset")
    Optional<AssetDisposalRequest> findWithAssetById(Long id);

    boolean existsByAssetIdAndStatusIn(Long assetId, Collection<DisposalRequestStatus> statuses);

    long countByStatusIn(Collection<DisposalRequestStatus> statuses);

    @EntityGraph(attributePaths = "asset")
    List<AssetDisposalRequest> findByAssetIdOrderByCreatedAtDesc(Long assetId);

    @EntityGraph(attributePaths = "asset")
    Page<AssetDisposalRequest> findByStatusOrderBySubmittedAtAsc(DisposalRequestStatus status, Pageable pageable);

    @EntityGraph(attributePaths = "asset")
    @Query("""
            SELECT dr FROM AssetDisposalRequest dr
            WHERE (:assetId IS NULL OR dr.asset.id = :assetId)
              AND (:status IS NULL OR dr.status = :status)
            """)
    Page<AssetDisposalRequest> search(
            @Param("assetId") Long assetId,
            @Param("status") DisposalRequestStatus status,
            Pageable pageable);
}

