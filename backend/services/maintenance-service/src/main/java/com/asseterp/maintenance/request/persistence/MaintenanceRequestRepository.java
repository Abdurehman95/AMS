package com.asseterp.maintenance.request.persistence;

import com.asseterp.maintenance.request.domain.MaintenanceRequest;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface MaintenanceRequestRepository
        extends JpaRepository<MaintenanceRequest, Long>, JpaSpecificationExecutor<MaintenanceRequest> {

    Optional<MaintenanceRequest> findByRequestReferenceIgnoreCase(String requestReference);

    boolean existsByRequestReferenceIgnoreCase(String requestReference);

    List<MaintenanceRequest> findByAssetIdOrderByRequestDateDesc(Long assetId);
}

