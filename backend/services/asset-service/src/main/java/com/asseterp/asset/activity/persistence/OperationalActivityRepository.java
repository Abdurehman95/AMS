package com.asseterp.asset.activity.persistence;

import com.asseterp.asset.activity.domain.OperationalActivity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface OperationalActivityRepository
        extends JpaRepository<OperationalActivity, Long>, JpaSpecificationExecutor<OperationalActivity> {
}

