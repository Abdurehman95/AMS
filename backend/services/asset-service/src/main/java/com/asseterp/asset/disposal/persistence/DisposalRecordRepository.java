package com.asseterp.asset.disposal.persistence;

import com.asseterp.asset.disposal.domain.DisposalRecord;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface DisposalRecordRepository
        extends JpaRepository<DisposalRecord, Long>, JpaSpecificationExecutor<DisposalRecord> {

    @EntityGraph(attributePaths = {"disposalRequest", "asset"})
    Optional<DisposalRecord> findByAssetId(Long assetId);

    boolean existsByAssetId(Long assetId);

    @Override
    @EntityGraph(attributePaths = {"disposalRequest", "asset"})
    Page<DisposalRecord> findAll(Specification<DisposalRecord> spec, Pageable pageable);
}
