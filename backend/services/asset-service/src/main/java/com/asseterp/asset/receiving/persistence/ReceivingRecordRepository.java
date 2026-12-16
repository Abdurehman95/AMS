package com.asseterp.asset.receiving.persistence;

import com.asseterp.asset.receiving.domain.ReceivingRecord;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface ReceivingRecordRepository
        extends JpaRepository<ReceivingRecord, Long>, JpaSpecificationExecutor<ReceivingRecord> {

    Optional<ReceivingRecord> findByReceivingReferenceIgnoreCase(String receivingReference);

    boolean existsByReceivingReferenceIgnoreCase(String receivingReference);
}

