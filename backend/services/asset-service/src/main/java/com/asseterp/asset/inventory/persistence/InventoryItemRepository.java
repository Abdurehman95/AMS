package com.asseterp.asset.inventory.persistence;

import com.asseterp.asset.inventory.domain.InventoryItem;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface InventoryItemRepository
        extends JpaRepository<InventoryItem, Long>, JpaSpecificationExecutor<InventoryItem> {

    boolean existsBySkuIgnoreCase(String sku);

    @EntityGraph(attributePaths = {"category", "location"})
    Optional<InventoryItem> findWithDetailsById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM InventoryItem i WHERE i.id = :id")
    Optional<InventoryItem> findByIdForUpdate(@Param("id") Long id);

    @Modifying(flushAutomatically = true)
    @Query("UPDATE InventoryItem i "
            + "SET i.availableQuantity = i.availableQuantity + :quantity, "
            + "    i.version = i.version + 1, "
            + "    i.updatedAt = :now "
            + "WHERE i.id = :id")
    int addAvailableAtomic(
            @Param("id") Long id,
            @Param("quantity") int quantity,
            @Param("now") Instant now);

    @Modifying(flushAutomatically = true)
    @Query("UPDATE InventoryItem i "
            + "SET i.availableQuantity = i.availableQuantity - :quantity, "
            + "    i.version = i.version + 1, "
            + "    i.updatedAt = :now "
            + "WHERE i.id = :id AND i.availableQuantity >= :quantity")
    int deductAvailableAtomic(
            @Param("id") Long id,
            @Param("quantity") int quantity,
            @Param("now") Instant now);

    @Modifying(flushAutomatically = true)
    @Query("UPDATE InventoryItem i "
            + "SET i.availableQuantity = i.availableQuantity - :quantity, "
            + "    i.damagedQuantity = i.damagedQuantity + :quantity, "
            + "    i.version = i.version + 1, "
            + "    i.updatedAt = :now "
            + "WHERE i.id = :id AND i.availableQuantity >= :quantity")
    int markDamagedAtomic(
            @Param("id") Long id,
            @Param("quantity") int quantity,
            @Param("now") Instant now);

    @Modifying(flushAutomatically = true)
    @Query("UPDATE InventoryItem i "
            + "SET i.availableQuantity = i.availableQuantity - :quantity, "
            + "    i.reservedQuantity = i.reservedQuantity + :quantity, "
            + "    i.version = i.version + 1, "
            + "    i.updatedAt = :now "
            + "WHERE i.id = :id AND i.availableQuantity >= :quantity")
    int reserveAtomic(
            @Param("id") Long id,
            @Param("quantity") int quantity,
            @Param("now") Instant now);

    @Modifying(flushAutomatically = true)
    @Query("UPDATE InventoryItem i "
            + "SET i.reservedQuantity = i.reservedQuantity - :quantity, "
            + "    i.availableQuantity = i.availableQuantity + :quantity, "
            + "    i.version = i.version + 1, "
            + "    i.updatedAt = :now "
            + "WHERE i.id = :id AND i.reservedQuantity >= :quantity")
    int releaseAtomic(
            @Param("id") Long id,
            @Param("quantity") int quantity,
            @Param("now") Instant now);

    @Modifying(flushAutomatically = true)
    @Query("UPDATE InventoryItem i "
            + "SET i.availableQuantity = :quantity, "
            + "    i.version = i.version + 1, "
            + "    i.updatedAt = :now "
            + "WHERE i.id = :id")
    int adjustAvailableAtomic(
            @Param("id") Long id,
            @Param("quantity") int quantity,
            @Param("now") Instant now);
}

