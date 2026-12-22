package com.asseterp.reporting.audit.application;

import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.reporting.audit.api.dto.AuditEventRequest;
import com.asseterp.reporting.audit.api.dto.AuditLogResponse;
import com.asseterp.reporting.audit.domain.AuditLog;
import com.asseterp.reporting.audit.persistence.AuditLogRepository;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditLogService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "eventTimestamp", "serviceName", "action");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "eventTimestamp").and(Sort.by(Sort.Direction.DESC, "id"));
    private static final Set<String> SENSITIVE_KEYS = Set.of(
            "password", "passwd", "secret", "token", "access_token", "refresh_token",
            "authorization", "credential", "licensekey", "license_key", "licensekeysecret",
            "productkey", "product_key");

    private final AuditLogRepository auditLogRepository;

    public AuditLogService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional
    public AuditLogResponse record(AuditEventRequest request) {
        return auditLogRepository.findByEventId(request.eventId())
                .map(AuditLogResponse::from)
                .orElseGet(() -> {
                    Map<String, Object> sanitized = sanitizeDetails(request.details());
                    try {
                        AuditLog saved = auditLogRepository.saveAndFlush(AuditLog.create(
                                request.eventId(),
                                request.serviceName(),
                                request.entityType(),
                                request.entityId(),
                                request.action(),
                                request.performedBySubjectId(),
                                request.eventTimestamp(),
                                request.correlationId(),
                                request.result(),
                                sanitized));
                        return AuditLogResponse.from(saved);
                    } catch (DataIntegrityViolationException ex) {
                        return auditLogRepository.findByEventId(request.eventId())
                                .map(AuditLogResponse::from)
                                .orElseThrow(() -> ex);
                    }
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
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        Specification<AuditLog> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (serviceName != null && !serviceName.isBlank()) {
                predicates.add(cb.equal(root.get("serviceName"), serviceName.trim()));
            }
            if (entityType != null && !entityType.isBlank()) {
                predicates.add(cb.equal(root.get("entityType"), entityType.trim()));
            }
            if (entityId != null && !entityId.isBlank()) {
                predicates.add(cb.equal(root.get("entityId"), entityId.trim()));
            }
            if (action != null && !action.isBlank()) {
                predicates.add(cb.equal(root.get("action"), action.trim()));
            }
            if (performedBy != null && !performedBy.isBlank()) {
                predicates.add(cb.equal(root.get("performedBySubjectId"), performedBy.trim()));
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

    @Transactional(readOnly = true)
    public AuditLogResponse getById(Long auditId) {
        return auditLogRepository.findById(auditId)
                .map(AuditLogResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException("Audit record not found: " + auditId));
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditLogResponse> getByEntity(String entityType, String entityId, Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        return PageResponse.from(auditLogRepository
                .findByEntityTypeAndEntityId(entityType, entityId, validated)
                .map(AuditLogResponse::from));
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditLogResponse> getByUser(String userId, Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        return PageResponse.from(auditLogRepository
                .findByPerformedBySubjectId(userId, validated)
                .map(AuditLogResponse::from));
    }

    static Map<String, Object> sanitizeDetails(Map<String, Object> raw) {
        if (raw == null || raw.isEmpty()) {
            return Map.of();
        }
        Map<String, Object> sanitized = new LinkedHashMap<>();
        raw.forEach((key, value) -> {
            if (key == null) {
                return;
            }
            String lower = key.toLowerCase(Locale.ROOT);
            boolean sensitive = SENSITIVE_KEYS.stream().anyMatch(lower::contains);
            if (sensitive) {
                sanitized.put(key, "[REDACTED]");
            } else if (value instanceof Map<?, ?> nested) {
                Map<String, Object> nestedMap = new LinkedHashMap<>();
                nested.forEach((nk, nv) -> {
                    if (nk != null) {
                        nestedMap.put(String.valueOf(nk), nv);
                    }
                });
                sanitized.put(key, sanitizeDetails(nestedMap));
            } else {
                sanitized.put(key, value);
            }
        });
        return sanitized;
    }
}
