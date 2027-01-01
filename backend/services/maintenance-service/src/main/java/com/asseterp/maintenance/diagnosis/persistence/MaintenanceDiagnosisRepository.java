package com.asseterp.maintenance.diagnosis.persistence;

import com.asseterp.maintenance.diagnosis.domain.MaintenanceDiagnosis;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MaintenanceDiagnosisRepository extends JpaRepository<MaintenanceDiagnosis, Long> {

    List<MaintenanceDiagnosis> findByMaintenanceRequestIdOrderByDiagnosedAtDesc(Long maintenanceRequestId);

    Optional<MaintenanceDiagnosis> findFirstByMaintenanceRequestIdOrderByDiagnosedAtDesc(Long maintenanceRequestId);

    @Query(value = """
            SELECT DISTINCT ON (maintenance_request_id) *
            FROM maintenance_diagnoses
            WHERE maintenance_request_id IN (:requestIds)
            ORDER BY maintenance_request_id, diagnosed_at DESC, id DESC
            """, nativeQuery = true)
    List<MaintenanceDiagnosis> findLatestByRequestIds(@Param("requestIds") Collection<Long> requestIds);
}

