package com.asseterp.maintenance.request.persistence;

import com.asseterp.maintenance.request.domain.MaintenanceAssignmentHistory;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MaintenanceAssignmentHistoryRepository extends JpaRepository<MaintenanceAssignmentHistory, Long> {

    List<MaintenanceAssignmentHistory> findByMaintenanceRequestIdOrderByAssignedAtDescIdDesc(Long maintenanceRequestId);
}

