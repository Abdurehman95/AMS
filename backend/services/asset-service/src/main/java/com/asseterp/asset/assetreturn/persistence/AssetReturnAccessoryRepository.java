package com.asseterp.asset.assetreturn.persistence;

import com.asseterp.asset.assetreturn.domain.AssetReturnAccessory;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AssetReturnAccessoryRepository extends JpaRepository<AssetReturnAccessory, Long> {
    List<AssetReturnAccessory> findByAssetReturnIdOrderByIdAsc(Long assetReturnId);
    List<AssetReturnAccessory> findByAssetReturnIdInOrderByIdAsc(java.util.Collection<Long> assetReturnIds);
    void deleteByAssetReturnId(Long assetReturnId);
}

