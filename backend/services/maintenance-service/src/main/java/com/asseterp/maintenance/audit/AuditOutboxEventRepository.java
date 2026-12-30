package com.asseterp.maintenance.audit;

import com.asseterp.common.audit.AuditOutboxStatus;
import com.asseterp.common.audit.OutboxEventCategory;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface AuditOutboxEventRepository
        extends JpaRepository<AuditOutboxEvent, Long>, JpaSpecificationExecutor<AuditOutboxEvent> {

    List<AuditOutboxEvent> findTop50ByStatusAndNextAttemptAtLessThanEqualOrderByNextAttemptAtAscIdAsc(
            AuditOutboxStatus status, Instant now);

    Optional<AuditOutboxEvent> findByEventId(String eventId);

    Page<AuditOutboxEvent> findByStatusOrderByCreatedAtDescIdDesc(AuditOutboxStatus status, Pageable pageable);

    Page<AuditOutboxEvent> findAllByOrderByCreatedAtDescIdDesc(Pageable pageable);

    long countByStatus(AuditOutboxStatus status);

    long countByStatusAndEventCategory(AuditOutboxStatus status, OutboxEventCategory eventCategory);

    long countByStatusAndNextAttemptAtLessThanEqual(AuditOutboxStatus status, Instant cutoff);
}

