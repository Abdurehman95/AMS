package com.asseterp.asset.condition.persistence;

import com.asseterp.asset.condition.domain.AssetConditionHistory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AssetConditionHistoryRepository extends JpaRepository<AssetConditionHistory, Long> {

    Page<AssetConditionHistory> findByAssetIdOrderByChangedAtDesc(Long assetId, Pageable pageable);
}

