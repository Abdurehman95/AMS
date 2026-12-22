package com.asseterp.maintenance.activity.persistence;

import com.asseterp.maintenance.activity.domain.MaintenanceActivity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface MaintenanceActivityRepository
        extends JpaRepository<MaintenanceActivity, Long>, JpaSpecificationExecutor<MaintenanceActivity> {
}

