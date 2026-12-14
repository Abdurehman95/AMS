package com.asseterp.maintenance.material.persistence;

import com.asseterp.maintenance.material.domain.MaintenanceMaterialUsage;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MaintenanceMaterialUsageRepository extends JpaRepository<MaintenanceMaterialUsage, Long> {

    @EntityGraph(attributePaths = "sparePart")
    List<MaintenanceMaterialUsage> findByMaintenanceRequestIdOrderByUsedAtDesc(Long maintenanceRequestId);

    @EntityGraph(attributePaths = {"sparePart", "maintenanceRequest"})
    @Query("SELECT u FROM MaintenanceMaterialUsage u WHERE u.maintenanceRequest.assetId = :assetId ORDER BY u.usedAt DESC")
    List<MaintenanceMaterialUsage> findHistoryByAssetId(@Param("assetId") Long assetId);
}

