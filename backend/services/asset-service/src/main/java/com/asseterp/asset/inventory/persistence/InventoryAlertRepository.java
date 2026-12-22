package com.asseterp.asset.inventory.persistence;

import com.asseterp.asset.inventory.domain.InventoryAlert;
import com.asseterp.asset.inventory.domain.InventoryAlertStatus;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InventoryAlertRepository extends JpaRepository<InventoryAlert, Long> {

    Optional<InventoryAlert> findByInventoryItemIdAndAlertStatus(Long inventoryItemId, InventoryAlertStatus status);

    @EntityGraph(attributePaths = {"inventoryItem"})
    Page<InventoryAlert> findByAlertStatusOrderByTriggeredAtDesc(InventoryAlertStatus status, Pageable pageable);

    @EntityGraph(attributePaths = {"inventoryItem"})
    Page<InventoryAlert> findAllByOrderByTriggeredAtDesc(Pageable pageable);
}

