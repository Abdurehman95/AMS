package com.asseterp.asset.asset.persistence;

import com.asseterp.asset.asset.domain.Asset;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AssetRepository extends JpaRepository<Asset, Long>, JpaSpecificationExecutor<Asset> {

    boolean existsByAssetTagIgnoreCase(String assetTag);

    boolean existsBySerialNumberIgnoreCase(String serialNumber);

    boolean existsBySerialNumberIgnoreCaseAndIdNot(String serialNumber, Long id);

    long countByReceivedItemId(Long receivedItemId);

    @Query("SELECT a.receivedItem.id, COUNT(a) FROM Asset a WHERE a.receivedItem.id IN :ids GROUP BY a.receivedItem.id")
    List<Object[]> countGroupedByReceivedItemIds(@Param("ids") Collection<Long> ids);

    @EntityGraph(attributePaths = {"category", "receivedItem", "receivedItem.receivingRecord", "hardwareModel", "locationEntity"})
    Optional<Asset> findWithDetailsById(Long id);

    long countByHardwareModelId(Long hardwareModelId);

    long countByLocationEntityId(Long locationId);

    java.util.List<Asset> findByHardwareModelIdAndStatus(Long hardwareModelId, com.asseterp.asset.asset.domain.AssetStatus status);

    @Override
    @EntityGraph(attributePaths = {"category", "receivedItem", "receivedItem.receivingRecord", "hardwareModel", "locationEntity"})
    org.springframework.data.domain.Page<Asset> findAll(
            org.springframework.data.jpa.domain.Specification<Asset> spec,
            org.springframework.data.domain.Pageable pageable);

    @EntityGraph(attributePaths = {"category", "receivedItem", "receivedItem.receivingRecord", "hardwareModel", "locationEntity"})
    Optional<Asset> findByAssetTagIgnoreCase(String assetTag);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM Asset a WHERE a.id = :id")
    Optional<Asset> findByIdForUpdate(@Param("id") Long id);
}

