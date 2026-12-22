package com.asseterp.asset.activity.application;

import com.asseterp.asset.activity.api.dto.OperationalActivityResponse;
import com.asseterp.asset.activity.domain.ActivityScope;
import com.asseterp.asset.activity.domain.OperationalActivity;
import com.asseterp.asset.activity.persistence.OperationalActivityRepository;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.CommonRoles;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OperationalActivityService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "occurredAt", "eventType", "scope");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "occurredAt").and(Sort.by(Sort.Direction.DESC, "id"));

    private final OperationalActivityRepository repository;

    public OperationalActivityService(OperationalActivityRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public void record(
            String eventType,
            ActivityScope scope,
            String entityType,
            Object entityId,
            String resourceReference,
            String targetSubjectId,
            String summary) {
        record(eventType, scope, entityType, entityId, resourceReference, targetSubjectId, summary, "SUCCESS");
    }

    @Transactional
    public void record(
            String eventType,
            ActivityScope scope,
            String entityType,
            Object entityId,
            String resourceReference,
            String targetSubjectId,
            String summary,
            String outcome) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String actor = auth != null ? SecuritySubjectUtils.requireSubject(auth) : "system";
        repository.save(OperationalActivity.create(
                eventType,
                actor,
                scope,
                entityType,
                entityId == null ? "0" : String.valueOf(entityId),
                resourceReference,
                targetSubjectId,
                summary,
                outcome));
    }

    @Transactional(readOnly = true)
    public PageResponse<OperationalActivityResponse> search(
            Authentication authentication,
            ActivityScope scopeFilter,
            String eventType,
            String entityType,
            String entityId,
            Instant from,
            Instant to,
            Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String caller = SecuritySubjectUtils.requireSubject(authentication);
        Set<ActivityScope> allowedScopes = resolveAllowedScopes(authentication);
        boolean custodianOnly = isCustodianOnly(authentication);

        Specification<OperationalActivity> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (custodianOnly) {
                predicates.add(cb.or(
                        cb.equal(root.get("targetSubjectId"), caller),
                        cb.equal(root.get("actorSubjectId"), caller)));
            } else if (!allowedScopes.isEmpty()) {
                predicates.add(root.get("scope").in(allowedScopes));
            }
            if (scopeFilter != null) {
                predicates.add(cb.equal(root.get("scope"), scopeFilter));
            }
            if (eventType != null && !eventType.isBlank()) {
                predicates.add(cb.equal(root.get("eventType"), eventType.trim()));
            }
            if (entityType != null && !entityType.isBlank()) {
                predicates.add(cb.equal(root.get("entityType"), entityType.trim()));
            }
            if (entityId != null && !entityId.isBlank()) {
                predicates.add(cb.equal(root.get("entityId"), entityId.trim()));
            }
            if (from != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("occurredAt"), from));
            }
            if (to != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("occurredAt"), to));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return PageResponse.from(repository.findAll(spec, validated).map(OperationalActivityResponse::from));
    }

    @Transactional(readOnly = true)
    public List<OperationalActivityResponse> recentForSubject(String subjectId, int limit) {
        int safeLimit = Math.max(1, Math.min(limit, 50));
        Pageable pageable = org.springframework.data.domain.PageRequest.of(0, safeLimit, DEFAULT_SORT);
        Specification<OperationalActivity> spec = (root, query, cb) -> cb.or(
                cb.equal(root.get("targetSubjectId"), subjectId),
                cb.equal(root.get("actorSubjectId"), subjectId));
        return repository.findAll(spec, pageable).stream()
                .map(OperationalActivityResponse::from)
                .toList();
    }

    private Set<ActivityScope> resolveAllowedScopes(Authentication auth) {
        List<String> roles = SecuritySubjectUtils.extractRoleNames(auth);
        if (roles.contains(CommonRoles.SYSTEM_ADMIN) || roles.contains(CommonRoles.AUDITOR)) {
            return EnumSet.allOf(ActivityScope.class);
        }
        Set<ActivityScope> scopes = EnumSet.noneOf(ActivityScope.class);
        if (roles.contains(CommonRoles.ASSET_OFFICER)) {
            scopes.add(ActivityScope.ASSET);
            scopes.add(ActivityScope.RECEIVING);
            scopes.add(ActivityScope.APPROVAL);
            scopes.add(ActivityScope.CUSTODIAN);
        }
        if (roles.contains(CommonRoles.STORE_OFFICER)) {
            scopes.add(ActivityScope.RECEIVING);
        }
        if (roles.contains(CommonRoles.AUTHORIZED_MANAGER)) {
            scopes.add(ActivityScope.APPROVAL);
            scopes.add(ActivityScope.ASSET);
        }
        if (roles.contains(CommonRoles.WORKSHOP_TECHNICIAN)) {
            scopes.add(ActivityScope.ASSET);
        }
        if (roles.contains(CommonRoles.DEPARTMENT_CUSTODIAN)) {
            scopes.add(ActivityScope.CUSTODIAN);
        }
        return scopes;
    }

    private boolean isCustodianOnly(Authentication auth) {
        List<String> roles = SecuritySubjectUtils.extractRoleNames(auth);
        return roles.contains(CommonRoles.DEPARTMENT_CUSTODIAN)
                && !roles.contains(CommonRoles.SYSTEM_ADMIN)
                && !roles.contains(CommonRoles.ASSET_OFFICER)
                && !roles.contains(CommonRoles.STORE_OFFICER)
                && !roles.contains(CommonRoles.WORKSHOP_TECHNICIAN)
                && !roles.contains(CommonRoles.AUTHORIZED_MANAGER)
                && !roles.contains(CommonRoles.AUDITOR);
    }
}

