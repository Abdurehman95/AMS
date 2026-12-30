package com.asseterp.reporting.audit.persistence;

import com.asseterp.reporting.audit.domain.AuditLog;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long>, JpaSpecificationExecutor<AuditLog> {

    Optional<AuditLog> findByEventId(String eventId);

    Page<AuditLog> findByEntityTypeAndEntityId(
            String entityType, String entityId, Pageable pageable);

    Page<AuditLog> findByPerformedBySubjectId(
            String performedBySubjectId, Pageable pageable);

    List<AuditLog> findByCorrelationIdOrderByEventTimestampAscIdAsc(String correlationId);
}
