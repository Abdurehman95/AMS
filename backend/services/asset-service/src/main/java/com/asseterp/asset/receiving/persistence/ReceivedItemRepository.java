package com.asseterp.asset.receiving.persistence;

import com.asseterp.asset.receiving.domain.ReceivedItem;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface ReceivedItemRepository
        extends JpaRepository<ReceivedItem, Long>, JpaSpecificationExecutor<ReceivedItem> {

    @EntityGraph(attributePaths = "receivingRecord")
    Optional<ReceivedItem> findWithRecordById(Long id);

    List<ReceivedItem> findByReceivingRecordIdOrderByIdAsc(Long receivingRecordId);

    @Override
    @EntityGraph(attributePaths = "receivingRecord")
    Page<ReceivedItem> findAll(Specification<ReceivedItem> spec, Pageable pageable);
}

