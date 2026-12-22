package com.asseterp.asset.location.persistence;

import com.asseterp.asset.location.domain.AssetLocationHistory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AssetLocationHistoryRepository extends JpaRepository<AssetLocationHistory, Long> {

    Page<AssetLocationHistory> findByAssetIdOrderByEffectiveDateDescIdDesc(Long assetId, Pageable pageable);
}

