package com.asseterp.maintenance.request.persistence;

import com.asseterp.maintenance.request.domain.MaintenancePriority;
import com.asseterp.maintenance.request.domain.MaintenanceRequest;
import com.asseterp.maintenance.request.domain.MaintenanceStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MaintenanceRequestRepository extends JpaRepository<MaintenanceRequest, Long> {

    Optional<MaintenanceRequest> findByRequestReferenceIgnoreCase(String requestReference);

    boolean existsByRequestReferenceIgnoreCase(String requestReference);

    List<MaintenanceRequest> findByAssetIdOrderByRequestDateDesc(Long assetId);

    @Query("""
            SELECT mr FROM MaintenanceRequest mr
            WHERE (:assetId IS NULL OR mr.assetId = :assetId)
              AND (:status IS NULL OR mr.status = :status)
              AND (:priority IS NULL OR mr.priority = :priority)
              AND (:technician IS NULL OR mr.assignedTechnicianSubjectId = :technician)
            """)
    Page<MaintenanceRequest> search(
            @Param("assetId") Long assetId,
            @Param("status") MaintenanceStatus status,
            @Param("priority") MaintenancePriority priority,
            @Param("technician") String technician,
            Pageable pageable);
}

