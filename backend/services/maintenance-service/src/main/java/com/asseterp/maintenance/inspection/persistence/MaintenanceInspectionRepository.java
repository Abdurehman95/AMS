package com.asseterp.maintenance.inspection.persistence;

import com.asseterp.maintenance.inspection.domain.MaintenanceInspection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MaintenanceInspectionRepository extends JpaRepository<MaintenanceInspection, Long> {

    List<MaintenanceInspection> findByMaintenanceRequestIdOrderByInspectionDateDesc(Long maintenanceRequestId);
}

