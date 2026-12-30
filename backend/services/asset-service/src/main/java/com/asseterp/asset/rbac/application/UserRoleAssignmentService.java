package com.asseterp.asset.rbac.application;

import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.common.audit.AuditResult;
import com.asseterp.asset.rbac.api.dto.AssignUserRolesRequest;
import com.asseterp.asset.rbac.api.dto.EffectiveAccessResponse;
import com.asseterp.asset.rbac.api.dto.UserRoleAssignmentResponse;
import com.asseterp.asset.rbac.domain.ActorCategory;
import com.asseterp.asset.rbac.domain.Role;
import com.asseterp.asset.rbac.domain.UserRoleAssignment;
import com.asseterp.asset.rbac.persistence.RoleRepository;
import com.asseterp.asset.rbac.persistence.UserRoleAssignmentRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserRoleAssignmentService {

    private static final Set<String> ALLOWED_SORT_FIELDS =
            Set.of("id", "assignedAt", "keycloakUserId");
    private static final Sort DEFAULT_SORT =
            Sort.by(Sort.Direction.DESC, "assignedAt").and(Sort.by("id"));

    private final UserRoleAssignmentRepository assignmentRepository;
    private final RoleRepository roleRepository;
    private final AuditPublisher auditPublisher;

    public UserRoleAssignmentService(
            UserRoleAssignmentRepository assignmentRepository,
            RoleRepository roleRepository,
            AuditPublisher auditPublisher) {
        this.assignmentRepository = assignmentRepository;
        this.roleRepository = roleRepository;
        this.auditPublisher = auditPublisher;
    }

    @Transactional(readOnly = true)
    public PageResponse<UserRoleAssignmentResponse> listAssignments(
            ActorCategory actorCategory,
            Long roleId,
            String keycloakUserId,
            Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String cleanUser = keycloakUserId != null && !keycloakUserId.isBlank()
                ? keycloakUserId.trim() : null;

        Specification<UserRoleAssignment> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (actorCategory != null) {
                predicates.add(cb.equal(root.get("role").get("actorCategory"), actorCategory));
            }
            if (roleId != null) {
                predicates.add(cb.equal(root.get("role").get("id"), roleId));
            }
            if (cleanUser != null) {
                predicates.add(cb.equal(root.get("keycloakUserId"), cleanUser));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return PageResponse.from(
                assignmentRepository.findAll(spec, validated).map(UserRoleAssignmentResponse::from));
    }

    @Transactional(readOnly = true)
    public List<UserRoleAssignmentResponse> getUserAssignments(String keycloakUserId) {
        return assignmentRepository.findByKeycloakUserIdOrderByAssignedAtDesc(keycloakUserId.trim())
                .stream()
                .map(UserRoleAssignmentResponse::from)
                .toList();
    }

    @Transactional
    public UserRolesUpdatedResult assignUserRoles(
            String keycloakUserId,
            AssignUserRolesRequest request,
            String callerSubject) {
        String cleanUserId = keycloakUserId != null ? keycloakUserId.trim() : "";
        if (cleanUserId.isBlank()) {
            throw new BusinessRuleException(
                    "INVALID_USER_ID",
                    HttpStatus.BAD_REQUEST,
                    "Keycloak user subject ID is required.");
        }

        List<Role> targetRoles = resolveTargetRoles(request);
        for (Role r : targetRoles) {
            if (!r.isActive()) {
                throw new BusinessRuleException(
                        "INACTIVE_ROLE",
                        HttpStatus.BAD_REQUEST,
                        "Cannot assign inactive role '" + r.getName() + "'.");
            }
        }

        List<UserRoleAssignment> existing = assignmentRepository
                .findByKeycloakUserIdOrderByAssignedAtDesc(cleanUserId);
        boolean currentlyAdmin = existing.stream()
                .anyMatch(a -> "SYSTEM_ADMIN".equals(a.getRole().getName()));
        boolean keepsAdmin = targetRoles.stream()
                .anyMatch(r -> "SYSTEM_ADMIN".equals(r.getName()));

        if (currentlyAdmin && !keepsAdmin) {
            List<String> adminUsers = assignmentRepository
                    .findDistinctUserIdsByActorCategory(ActorCategory.SYSTEM_ADMIN);
            if (adminUsers.size() <= 1 && adminUsers.contains(cleanUserId)) {
                throw new ResourceConflictException(
                        "LAST_SYSTEM_ADMIN",
                        "Cannot remove SYSTEM_ADMIN from the last active System Administrator.");
            }
        }

        assignmentRepository.deleteByKeycloakUserId(cleanUserId);
        assignmentRepository.flush();

        String cleanUsername = request.username() != null && !request.username().isBlank()
                ? request.username().trim() : null;
        List<UserRoleAssignment> saved = new ArrayList<>();
        for (Role role : targetRoles) {
            saved.add(assignmentRepository.save(
                    UserRoleAssignment.assign(cleanUserId, cleanUsername, role, callerSubject)));
        }
        assignmentRepository.flush();

        List<String> previousRoleNames = existing.stream()
                .map(a -> a.getRole().getName())
                .sorted()
                .toList();
        List<String> roleNames = targetRoles.stream().map(Role::getName).sorted().toList();
        auditPublisher.publishChange(
                "USER_ROLE_ASSIGNMENT",
                cleanUserId,
                cleanUsername != null ? cleanUsername : cleanUserId,
                "USER_ROLE_UPDATED",
                null,
                AuditResult.SUCCESS,
                "User role assignments updated",
                Map.of("roles", previousRoleNames),
                Map.of("roles", roleNames),
                Map.of("keycloakUserId", cleanUserId));

        List<ActorCategory> actors = targetRoles.stream()
                .map(Role::getActorCategory)
                .distinct()
                .toList();
        List<String> permissions = targetRoles.stream()
                .flatMap(r -> r.getPermissions().stream().map(p -> p.getCode()))
                .distinct()
                .toList();

        return new UserRolesUpdatedResult(
                cleanUserId,
                saved.stream().map(UserRoleAssignmentResponse::from).toList(),
                new EffectiveAccessResponse(
                        cleanUserId,
                        roleNames,
                        actors,
                        permissions,
                        actors.size() == 1 && actors.contains(ActorCategory.DEPARTMENT_CUSTODIAN)));
    }

    private List<Role> resolveTargetRoles(AssignUserRolesRequest request) {
        Map<Long, Role> deduplicated = new LinkedHashMap<>();
        if (request.roleIds() != null && !request.roleIds().isEmpty()) {
            List<Role> byId = roleRepository.findByIdIn(request.roleIds());
            if (byId.size() != Set.copyOf(request.roleIds()).size()) {
                throw new BusinessRuleException(
                        "ROLE_NOT_FOUND",
                        HttpStatus.NOT_FOUND,
                        "One or more specified role IDs do not exist.");
            }
            for (Role role : byId) {
                deduplicated.put(role.getId(), role);
            }
        }
        if (request.roleNames() != null && !request.roleNames().isEmpty()) {
            List<String> upperNames = request.roleNames().stream()
                    .filter(n -> n != null && !n.isBlank())
                    .map(n -> n.trim().toUpperCase(Locale.ROOT))
                    .distinct()
                    .toList();
            List<Role> byName = upperNames.isEmpty()
                    ? List.of()
                    : roleRepository.findActiveWithPermissionsByUpperNames(upperNames);
            if (byName.size() != upperNames.size()) {
                throw new BusinessRuleException(
                        "ROLE_NOT_FOUND",
                        HttpStatus.NOT_FOUND,
                        "One or more specified role names do not exist or are inactive.");
            }
            for (Role role : byName) {
                deduplicated.put(role.getId(), role);
            }
        }
        return List.copyOf(deduplicated.values());
    }

    public record UserRolesUpdatedResult(
            String keycloakUserId,
            List<UserRoleAssignmentResponse> assignments,
            EffectiveAccessResponse effectiveAccess
    ) {
    }
}

