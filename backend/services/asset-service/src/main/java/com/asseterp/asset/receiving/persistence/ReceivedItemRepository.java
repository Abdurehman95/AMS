package com.asseterp.asset.receiving.persistence;

import com.asseterp.asset.receiving.domain.ReceivedItem;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReceivedItemRepository
        extends JpaRepository<ReceivedItem, Long>, JpaSpecificationExecutor<ReceivedItem> {

    @EntityGraph(attributePaths = "receivingRecord")
    Optional<ReceivedItem> findWithRecordById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @EntityGraph(attributePaths = "receivingRecord")
    @Query("SELECT r FROM ReceivedItem r WHERE r.id = :id")
    Optional<ReceivedItem> findByIdForUpdate(@Param("id") Long id);

    List<ReceivedItem> findByReceivingRecordIdOrderByIdAsc(Long receivingRecordId);

    @Override
    @EntityGraph(attributePaths = "receivingRecord")
    Page<ReceivedItem> findAll(Specification<ReceivedItem> spec, Pageable pageable);
}

