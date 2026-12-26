package com.asseterp.asset.software.persistence;

import com.asseterp.asset.software.domain.SoftwareRequestHistory;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SoftwareRequestHistoryRepository extends JpaRepository<SoftwareRequestHistory, Long> {
    List<SoftwareRequestHistory> findBySoftwareRequestIdOrderByOccurredAtAscIdAsc(Long softwareRequestId);
}

