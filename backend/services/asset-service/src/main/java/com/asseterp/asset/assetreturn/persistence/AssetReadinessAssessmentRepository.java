package com.asseterp.asset.assetreturn.persistence;

import com.asseterp.asset.assetreturn.domain.AssetReadinessAssessment;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AssetReadinessAssessmentRepository extends JpaRepository<AssetReadinessAssessment, Long> {
    Optional<AssetReadinessAssessment> findByAssetReturnId(Long assetReturnId);
    java.util.List<AssetReadinessAssessment> findByAssetReturnIdIn(java.util.Collection<Long> assetReturnIds);
}

