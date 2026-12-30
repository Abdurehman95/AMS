package com.asseterp.reporting.audit.application;

import com.asseterp.common.audit.AuditResult;
import com.asseterp.common.audit.AuditSanitizer;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.reporting.audit.api.dto.AuditEventRequest;
import com.asseterp.reporting.audit.api.dto.AuditLogResponse;
import com.asseterp.reporting.audit.domain.AuditLog;
import com.asseterp.reporting.audit.domain.ProcessedEvent;
import com.asseterp.reporting.audit.persistence.AuditLogRepository;
import com.asseterp.reporting.audit.persistence.ProcessedEventRepository;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class AuditLogService {

    private static final Logger log = LoggerFactory.getLogger(AuditLogService.class);
    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "eventTimestamp", "serviceName", "action", "result");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "eventTimestamp").and(Sort.by(Sort.Direction.DESC, "id"));
    private static final Set<String> AUDIT_ACCESS_ACTIONS = Set.of(
            "AUDIT_RECORD_VIEWED", "AUDIT_USER_TRAIL_VIEWED", "AUDIT_CORRELATION_VIEWED");

    private final AuditLogRepository auditLogRepository;
    private ProcessedEventRepository processedEventRepository;
    private TransactionTemplate txTemplate;
    private TransactionTemplate readOnlyTemplate;

    @Autowired(required = false)
    public void setProcessedEventRepository(ProcessedEventRepository processedEventRepository) {
        this.processedEventRepository = processedEventRepository;
    }

    @Autowired(required = false)
    public void setTransactionManager(PlatformTransactionManager transactionManager) {
        if (transactionManager != null) {
            this.txTemplate = new TransactionTemplate(transactionManager);
            TransactionTemplate ro = new TransactionTemplate(transactionManager);
            ro.setReadOnly(true);
            this.readOnlyTemplate = ro;
        }
    }

    public AuditLogService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    public AuditLogResponse record(AuditEventRequest request) {
        if (txTemplate == null) {
            return recordInTransaction(request);
        }
        try {
            return txTemplate.execute(status -> recordInTransaction(request));
        } catch (DataIntegrityViolationException ex) {
            // Concurrent duplicate delivery hit unique event_id; inner tx rolled back cleanly, now replay winner.
            AuditLogResponse existing = readOnlyTemplate.execute(status ->
                    auditLogRepository.findByEventId(request.eventId())
                            .map(AuditLogResponse::from)
                            .orElse(null));
            if (existing != null) {
                return existing;
            }
            throw ex;
        }
    }

    private AuditLogResponse recordInTransaction(AuditEventRequest request) {
        if (processedEventRepository != null
                && processedEventRepository.existsByEventId(request.eventId())) {
            return auditLogRepository.findByEventId(request.eventId())
                    .map(AuditLogResponse::from)
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Processed audit event missing audit log record: " + request.eventId()));
        }
        return auditLogRepository.findByEventId(request.eventId())
                .map(AuditLogResponse::from)
                .orElseGet(() -> {
                    Map<String, Object> sanitizedDetails = AuditSanitizer.sanitizeMap(request.details());
                    Map<String, Object> sanitizedPrevious = AuditSanitizer.sanitizeMap(request.previousValues());
                    Map<String, Object> sanitizedNew = AuditSanitizer.sanitizeMap(request.newValues());
                    Map<String, Object> sanitizedMeta = AuditSanitizer.sanitizeMap(request.metadata());
                    String normalizedResult = AuditResult.normalize(request.result()).name();

                    // Prefer server-side UTC timestamp if caller omitted it
                    Instant timestamp = request.eventTimestamp() != null ? request.eventTimestamp() : Instant.now();

                    String businessRef = trimOrNull(request.businessReference());
                    if (businessRef == null) {
                        businessRef = extractDetailString(sanitizedDetails,
                                "businessReference", "assetTag", "transferReference", "disposalReference",
                                "issueReference", "exceptionReference", "requestNumber", "requestReference",
                                "licenseCode", "productCode", "employeeCode", "taskReference");
                    }

                    String employeeId = trimOrNull(request.employeeId());
                    if (employeeId == null) {
                        employeeId = extractDetailString(sanitizedDetails, "employeeId", "employeeCode");
                    }

                    String reason = trimOrNull(request.reason());
                    if (reason == null) {
                        reason = extractDetailString(sanitizedDetails, "reason", "remarks", "notes");
                    }

                    if (processedEventRepository != null) {
                        processedEventRepository.saveAndFlush(ProcessedEvent.completed(
                                request.eventId(),
                                request.action(),
                                request.serviceName(),
                                trimOrNull(request.correlationId())));
                    }
                    AuditLog saved = auditLogRepository.saveAndFlush(AuditLog.create(
                            request.eventId(),
                            request.serviceName(),
                            request.entityType(),
                            request.entityId(),
                            businessRef,
                            request.action(),
                            request.performedBySubjectId(),
                            employeeId,
                            trimOrNull(request.actorRole()),
                            timestamp,
                            trimOrNull(request.correlationId()),
                            normalizedResult,
                            reason,
                            sanitizedPrevious,
                            sanitizedNew,
                            sanitizedMeta,
                            sanitizedDetails));
                    return AuditLogResponse.from(saved);
                });
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditLogResponse> search(
            String serviceName,
            String entityType,
            String entityId,
            String action,
            String performedBy,
            Instant fromTimestamp,
            Instant toTimestamp,
            Pageable pageable) {
        return search(
                serviceName, entityType, entityId, action, performedBy,
                null, null, null, null, null,
                fromTimestamp, toTimestamp, pageable);
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditLogResponse> search(
            String serviceName,
            String entityType,
            String entityId,
            String action,
            String performedBy,
            String employeeId,
            String businessReference,
            String assetTag,
            String result,
            String correlationId,
            Instant fromTimestamp,
            Instant toTimestamp,
            Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        Specification<AuditLog> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (hasText(serviceName)) {
                predicates.add(cb.equal(root.get("serviceName"), serviceName.trim()));
            }
            if (hasText(entityType)) {
                predicates.add(cb.equal(cb.upper(root.get("entityType")), entityType.trim().toUpperCase(Locale.ROOT)));
            }
            if (hasText(entityId)) {
                predicates.add(cb.equal(root.get("entityId"), entityId.trim()));
            }
            if (hasText(action)) {
                predicates.add(cb.like(cb.upper(root.get("action")), "%" + action.trim().toUpperCase(Locale.ROOT) + "%"));
            }
            if (hasText(performedBy)) {
                String cleanActor = performedBy.trim();
                String pattern = "%" + cleanActor.toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.equal(root.get("performedBySubjectId"), cleanActor),
                        cb.like(cb.lower(cb.coalesce(root.get("employeeId"), "")), pattern)));
            }
            if (hasText(employeeId)) {
                predicates.add(cb.equal(cb.upper(root.get("employeeId")), employeeId.trim().toUpperCase(Locale.ROOT)));
            }
            if (hasText(businessReference)) {
                String refPattern = "%" + businessReference.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(cb.coalesce(root.get("businessReference"), "")), refPattern),
                        cb.like(cb.lower(root.get("details").as(String.class)), refPattern)));
            }
            if (hasText(assetTag)) {
                String tagPattern = "%" + assetTag.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(cb.coalesce(root.get("businessReference"), "")), tagPattern),
                        cb.like(cb.lower(root.get("details").as(String.class)), tagPattern),
                        cb.like(cb.lower(root.get("newValues").as(String.class)), tagPattern),
                        cb.like(cb.lower(root.get("previousValues").as(String.class)), tagPattern)));
            }
            if (hasText(result)) {
                predicates.add(cb.equal(cb.upper(root.get("result")), result.trim().toUpperCase(Locale.ROOT)));
            }
            if (hasText(correlationId)) {
                predicates.add(cb.equal(root.get("correlationId"), correlationId.trim()));
            }
            if (fromTimestamp != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("eventTimestamp"), fromTimestamp));
            }
            if (toTimestamp != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("eventTimestamp"), toTimestamp));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(auditLogRepository.findAll(spec, validated).map(AuditLogResponse::from));
    }

    @Transactional
    public AuditLogResponse getById(Long auditId) {
        return getById(auditId, null, null);
    }

    @Transactional
    public AuditLogResponse getById(Long auditId, String viewerSubjectId, String correlationId) {
        AuditLog entity = auditLogRepository.findById(auditId)
                .orElseThrow(() -> new ResourceNotFoundException("Audit record not found: " + auditId));
        if (hasText(viewerSubjectId) && !AUDIT_ACCESS_ACTIONS.contains(entity.getAction())) {
            logInvestigationAccess("AUDIT_RECORD_VIEWED", String.valueOf(auditId),
                    entity.getBusinessReference(), viewerSubjectId, correlationId,
                    Map.of("viewedAction", entity.getAction(), "viewedEntityType", entity.getEntityType()));
        }
        return AuditLogResponse.from(entity);
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditLogResponse> getByEntity(String entityType, String entityId, Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        return PageResponse.from(auditLogRepository
                .findByEntityTypeAndEntityId(entityType, entityId, validated)
                .map(AuditLogResponse::from));
    }

    @Transactional
    public PageResponse<AuditLogResponse> getByUser(String userId, Pageable pageable) {
        return getByUser(userId, pageable, null, null);
    }

    @Transactional
    public PageResponse<AuditLogResponse> getByUser(
            String userId,
            Pageable pageable,
            String viewerSubjectId,
            String correlationId) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        if (hasText(viewerSubjectId)) {
            logInvestigationAccess("AUDIT_USER_TRAIL_VIEWED", userId, null, viewerSubjectId, correlationId,
                    Map.of("targetUserId", userId));
        }
        return PageResponse.from(auditLogRepository
                .findByPerformedBySubjectId(userId, validated)
                .map(AuditLogResponse::from));
    }

    @Transactional
    public List<AuditLogResponse> getByCorrelationId(
            String correlationId,
            String viewerSubjectId,
            String requestCorrelationId) {
        List<AuditLog> events = auditLogRepository.findByCorrelationIdOrderByEventTimestampAscIdAsc(correlationId.trim());
        if (hasText(viewerSubjectId)) {
            logInvestigationAccess("AUDIT_CORRELATION_VIEWED", correlationId, null, viewerSubjectId,
                    requestCorrelationId, Map.of("matchedCount", events.size()));
        }
        return events.stream().map(AuditLogResponse::from).toList();
    }

    private void logInvestigationAccess(
            String action,
            String targetEntityId,
            String targetRef,
            String viewerSubjectId,
            String correlationId,
            Map<String, Object> details) {
        try {
            auditLogRepository.save(AuditLog.create(
                    UUID.randomUUID().toString(),
                    "reporting-service",
                    "AUDIT_LOG",
                    targetEntityId,
                    targetRef,
                    action,
                    viewerSubjectId,
                    null,
                    null,
                    Instant.now(),
                    correlationId,
                    AuditResult.SUCCESS.name(),
                    "Audit investigation read access",
                    Map.of(),
                    Map.of(),
                    Map.of("accessType", "READ_INVESTIGATION"),
                    AuditSanitizer.sanitizeMap(details)));
        } catch (Exception ex) {
            log.warn("Failed to record audit access event {}: {}", action, ex.getMessage());
        }
    }

    static Map<String, Object> sanitizeDetails(Map<String, Object> raw) {
        return AuditSanitizer.sanitizeMap(raw);
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static String trimOrNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static String extractDetailString(Map<String, Object> details, String... keys) {
        if (details == null || details.isEmpty()) return null;
        for (String key : keys) {
            Object v = details.get(key);
            if (v != null) {
                String s = String.valueOf(v).trim();
                if (!s.isEmpty()) return s;
            }
        }
        return null;
    }
}
