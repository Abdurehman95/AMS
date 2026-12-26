package com.asseterp.asset.transfer.persistence;

import com.asseterp.asset.transfer.domain.AssetTransferHistory;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AssetTransferHistoryRepository extends JpaRepository<AssetTransferHistory, Long> {

    List<AssetTransferHistory> findByTransferRequestIdOrderByOccurredAtDescIdDesc(Long transferRequestId);
}

