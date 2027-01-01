package com.asseterp.maintenance.inspection.persistence;

import com.asseterp.maintenance.inspection.domain.MaintenanceInspection;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MaintenanceInspectionRepository extends JpaRepository<MaintenanceInspection, Long> {

    List<MaintenanceInspection> findByMaintenanceRequestIdOrderByInspectionDateDesc(Long maintenanceRequestId);

    Optional<MaintenanceInspection> findFirstByMaintenanceRequestIdOrderByInspectionDateDesc(Long maintenanceRequestId);

    @Query(value = """
            SELECT DISTINCT ON (maintenance_request_id) *
            FROM maintenance_inspections
            WHERE maintenance_request_id IN (:requestIds)
            ORDER BY maintenance_request_id, inspection_date DESC, id DESC
            """, nativeQuery = true)
    List<MaintenanceInspection> findLatestByRequestIds(@Param("requestIds") Collection<Long> requestIds);
}

