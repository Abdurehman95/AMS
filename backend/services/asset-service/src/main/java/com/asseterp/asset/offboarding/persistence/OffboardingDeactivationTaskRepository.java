package com.asseterp.asset.offboarding.persistence;

import com.asseterp.asset.offboarding.domain.DeactivationTaskStatus;
import com.asseterp.asset.offboarding.domain.OffboardingDeactivationTask;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OffboardingDeactivationTaskRepository
        extends JpaRepository<OffboardingDeactivationTask, Long>,
        JpaSpecificationExecutor<OffboardingDeactivationTask> {

    Optional<OffboardingDeactivationTask> findByOffboardingChecklistId(Long checklistId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT t FROM OffboardingDeactivationTask t WHERE t.id = :id")
    Optional<OffboardingDeactivationTask> findByIdForUpdate(@Param("id") Long id);

    long countByStatus(DeactivationTaskStatus status);

    Page<OffboardingDeactivationTask> findByStatusOrderByCreatedAtDesc(
            DeactivationTaskStatus status, Pageable pageable);
}

