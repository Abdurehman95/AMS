package com.asseterp.asset.asset.persistence;

import com.asseterp.asset.asset.domain.AssetDocument;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AssetDocumentRepository extends JpaRepository<AssetDocument, Long> {

    List<AssetDocument> findByAssetIdOrderByUploadedAtDesc(Long assetId);

    Optional<AssetDocument> findByIdAndAssetId(Long id, Long assetId);
}

