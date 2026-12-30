package com.asseterp.asset.kit.persistence;

import com.asseterp.asset.kit.domain.OnboardingKit;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OnboardingKitRepository extends JpaRepository<OnboardingKit, Long> {

    boolean existsByCodeIgnoreCase(String code);

    boolean existsByItemsHardwareModelId(Long hardwareModelId);

    @EntityGraph(attributePaths = {"items", "items.hardwareModel", "items.hardwareModel.category", "items.inventoryItem"})
    Optional<OnboardingKit> findWithItemsById(Long id);
}

