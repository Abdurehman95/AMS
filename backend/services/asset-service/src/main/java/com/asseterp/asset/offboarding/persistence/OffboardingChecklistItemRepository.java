package com.asseterp.asset.offboarding.persistence;

import com.asseterp.asset.offboarding.domain.OffboardingChecklistItem;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OffboardingChecklistItemRepository extends JpaRepository<OffboardingChecklistItem, Long> {

    Optional<OffboardingChecklistItem> findByIdAndChecklistId(Long id, Long checklistId);
}

