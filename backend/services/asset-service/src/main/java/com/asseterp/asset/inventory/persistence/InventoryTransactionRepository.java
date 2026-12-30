package com.asseterp.asset.inventory.persistence;

import com.asseterp.asset.inventory.domain.InventoryTransaction;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InventoryTransactionRepository extends JpaRepository<InventoryTransaction, Long> {

    @EntityGraph(attributePaths = {"inventoryItem"})
    Page<InventoryTransaction> findByInventoryItemIdOrderByOccurredAtDescIdDesc(Long inventoryItemId, Pageable pageable);

    @EntityGraph(attributePaths = {"inventoryItem"})
    List<InventoryTransaction> findByCustodianSubjectIdOrderByOccurredAtDescIdDesc(String custodianSubjectId);

    @EntityGraph(attributePaths = {"inventoryItem"})
    Optional<InventoryTransaction> findByIdempotencyKey(String idempotencyKey);
}

