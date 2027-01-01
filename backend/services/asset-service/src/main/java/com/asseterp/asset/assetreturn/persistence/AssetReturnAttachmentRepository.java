package com.asseterp.asset.assetreturn.persistence;

import com.asseterp.asset.assetreturn.domain.AssetReturnAttachment;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AssetReturnAttachmentRepository extends JpaRepository<AssetReturnAttachment, Long> {
    List<AssetReturnAttachment> findByAssetReturnIdOrderByUploadedAtDesc(Long assetReturnId);
    List<AssetReturnAttachment> findByAssetReturnIdInOrderByUploadedAtDesc(java.util.Collection<Long> assetReturnIds);
}

