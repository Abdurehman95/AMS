package com.asseterp.asset.offboarding.persistence;

import com.asseterp.asset.offboarding.domain.OffboardingChecklist;
import com.asseterp.asset.offboarding.domain.OffboardingChecklistStatus;
import java.util.Collection;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OffboardingChecklistRepository extends JpaRepository<OffboardingChecklist, Long> {

    boolean existsByEmployeeSubjectIdAndStatusIn(String employeeSubjectId, Collection<OffboardingChecklistStatus> statuses);

    @EntityGraph(attributePaths = {"department", "items"})
    Optional<OffboardingChecklist> findWithItemsById(Long id);

    @EntityGraph(attributePaths = {"department", "items"})
    Page<OffboardingChecklist> findByEmployeeSubjectIdOrderByInitiatedAtDesc(String employeeSubjectId, Pageable pageable);

    @EntityGraph(attributePaths = {"department", "items"})
    Page<OffboardingChecklist> findByStatusOrderByInitiatedAtDesc(OffboardingChecklistStatus status, Pageable pageable);

    @EntityGraph(attributePaths = {"department", "items"})
    Page<OffboardingChecklist> findAllByOrderByInitiatedAtDesc(Pageable pageable);
}

