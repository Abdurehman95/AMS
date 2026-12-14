package com.asseterp.maintenance.work.persistence;

import com.asseterp.maintenance.work.domain.MaintenanceWorkRecord;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MaintenanceWorkRecordRepository extends JpaRepository<MaintenanceWorkRecord, Long> {

    List<MaintenanceWorkRecord> findByMaintenanceRequestIdOrderByCreatedAtDesc(Long maintenanceRequestId);
}

