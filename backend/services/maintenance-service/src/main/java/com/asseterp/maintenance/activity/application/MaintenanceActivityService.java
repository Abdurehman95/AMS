package com.asseterp.maintenance.activity.application;

import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.CommonRoles;
import com.asseterp.common.security.SecuritySubjectUtils;
import com.asseterp.maintenance.activity.domain.MaintenanceActivity;
import com.asseterp.maintenance.activity.persistence.MaintenanceActivityRepository;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MaintenanceActivityService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "occurredAt", "eventType");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "occurredAt").and(Sort.by(Sort.Direction.DESC, "id"));

    private final MaintenanceActivityRepository repository;

    public MaintenanceActivityService(MaintenanceActivityRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public void record(
            String eventId,
            String eventType,
            String actor,
            String entityType,
            String entityId,
            String requestReference,
            Long assetId,
            String technicianSubjectId,
            String requesterSubjectId,
            String summary) {
        repository.save(MaintenanceActivity.create(
                eventId, eventType, actor, entityType, entityId, requestReference,
                assetId, technicianSubjectId, requesterSubjectId, summary));
    }

    @Transactional(readOnly = true)
    public PageResponse<MaintenanceActivityResponse> search(
            Authentication authentication,
            String eventType,
            Long assetId,
            Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String caller = SecuritySubjectUtils.requireSubject(authentication);
        List<String> roles = SecuritySubjectUtils.extractRoleNames(authentication);
        boolean broad = roles.contains(CommonRoles.SYSTEM_ADMIN)
                || roles.contains(CommonRoles.AUDITOR)
                || roles.contains(CommonRoles.ASSET_OFFICER)
                || roles.contains(CommonRoles.AUTHORIZED_MANAGER);
        boolean technicianOnly = roles.contains(CommonRoles.WORKSHOP_TECHNICIAN) && !broad;
        boolean custodianOnly = roles.contains(CommonRoles.DEPARTMENT_CUSTODIAN) && !broad && !technicianOnly;

        Specification<MaintenanceActivity> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (technicianOnly) {
                predicates.add(cb.or(
                        cb.equal(root.get("technicianSubjectId"), caller),
                        cb.equal(root.get("actorSubjectId"), caller)));
            } else if (custodianOnly) {
                predicates.add(cb.or(
                        cb.equal(root.get("requesterSubjectId"), caller),
                        cb.equal(root.get("actorSubjectId"), caller)));
            }
            if (eventType != null && !eventType.isBlank()) {
                predicates.add(cb.equal(root.get("eventType"), eventType.trim()));
            }
            if (assetId != null) {
                predicates.add(cb.equal(root.get("assetId"), assetId));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return PageResponse.from(repository.findAll(spec, validated).map(MaintenanceActivityResponse::from));
    }

    public record MaintenanceActivityResponse(
            Long id,
            String eventId,
            String eventType,
            String actorSubjectId,
            String entityType,
            String entityId,
            String requestReference,
            Long assetId,
            String summary,
            String outcome,
            Instant occurredAt) {
        public static MaintenanceActivityResponse from(MaintenanceActivity a) {
            return new MaintenanceActivityResponse(
                    a.getId(), a.getEventId(), a.getEventType(), a.getActorSubjectId(),
                    a.getEntityType(), a.getEntityId(), a.getRequestReference(),
                    a.getAssetId(), a.getSummary(), a.getOutcome(), a.getOccurredAt());
        }
    }
}
