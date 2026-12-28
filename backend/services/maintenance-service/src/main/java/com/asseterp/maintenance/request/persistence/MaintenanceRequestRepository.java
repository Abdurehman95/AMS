package com.asseterp.maintenance.request.persistence;

import com.asseterp.maintenance.request.domain.MaintenanceRequest;
import com.asseterp.maintenance.request.domain.MaintenanceStatus;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface MaintenanceRequestRepository
        extends JpaRepository<MaintenanceRequest, Long>, JpaSpecificationExecutor<MaintenanceRequest> {

    Optional<MaintenanceRequest> findByRequestReferenceIgnoreCase(String requestReference);

    boolean existsByRequestReferenceIgnoreCase(String requestReference);

    boolean existsByAssetIdAndStatusNotIn(Long assetId, Collection<MaintenanceStatus> statuses);

    long countByAssignedTechnicianSubjectIdAndStatusIn(String technicianSubjectId, Collection<MaintenanceStatus> statuses);

    long countByStatusIn(Collection<MaintenanceStatus> statuses);

    long countByStatusNotIn(Collection<MaintenanceStatus> statuses);

    List<MaintenanceRequest> findByAssetIdOrderByRequestDateDesc(Long assetId);
}

