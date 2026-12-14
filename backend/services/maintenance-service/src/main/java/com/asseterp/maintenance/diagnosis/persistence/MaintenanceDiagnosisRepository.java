package com.asseterp.maintenance.diagnosis.persistence;

import com.asseterp.maintenance.diagnosis.domain.MaintenanceDiagnosis;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MaintenanceDiagnosisRepository extends JpaRepository<MaintenanceDiagnosis, Long> {

    List<MaintenanceDiagnosis> findByMaintenanceRequestIdOrderByDiagnosedAtDesc(Long maintenanceRequestId);
}

