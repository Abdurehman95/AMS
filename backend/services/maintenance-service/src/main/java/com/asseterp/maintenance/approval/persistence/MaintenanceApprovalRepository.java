package com.asseterp.maintenance.approval.persistence;

import com.asseterp.maintenance.approval.domain.ApprovalStatus;
import com.asseterp.maintenance.approval.domain.MaintenanceApproval;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MaintenanceApprovalRepository extends JpaRepository<MaintenanceApproval, Long> {

    @EntityGraph(attributePaths = "maintenanceRequest")
    Optional<MaintenanceApproval> findWithRequestById(Long id);

    @EntityGraph(attributePaths = "maintenanceRequest")
    Page<MaintenanceApproval> findByApprovalStatusOrderByRequestedAtAsc(ApprovalStatus status, Pageable pageable);

    @EntityGraph(attributePaths = "maintenanceRequest")
    Page<MaintenanceApproval> findByApprovalStatusAndMaintenanceRequestMajorMaintenanceTrueOrderByRequestedAtAsc(
            ApprovalStatus status, Pageable pageable);

    List<MaintenanceApproval> findByMaintenanceRequestIdOrderByRequestedAtDesc(Long maintenanceRequestId);

    boolean existsByMaintenanceRequestIdAndApprovalStatus(Long maintenanceRequestId, ApprovalStatus approvalStatus);
}

