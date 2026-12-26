package com.asseterp.asset.offboarding.persistence;

import com.asseterp.asset.offboarding.domain.OffboardingDeactivationAttempt;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OffboardingDeactivationAttemptRepository
        extends JpaRepository<OffboardingDeactivationAttempt, Long> {

    List<OffboardingDeactivationAttempt> findByTaskIdOrderByAttemptNumberDesc(Long taskId);
}

