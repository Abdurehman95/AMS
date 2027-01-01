package com.asseterp.asset.rbac.application;

import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.rbac.api.dto.AssignedUserSummary;
import com.asseterp.asset.rbac.api.dto.CreateRoleRequest;
import com.asseterp.asset.rbac.api.dto.PermissionResponse;
import com.asseterp.asset.rbac.api.dto.RoleDetailResponse;
import com.asseterp.asset.rbac.api.dto.RoleResponse;
import com.asseterp.asset.rbac.api.dto.UpdateRoleRequest;
import com.asseterp.asset.rbac.domain.ActorCategory;
import com.asseterp.asset.rbac.domain.Permission;
import com.asseterp.asset.rbac.domain.PermissionActionType;
import com.asseterp.asset.rbac.domain.PermissionModule;
import com.asseterp.asset.rbac.domain.Role;
import com.asseterp.asset.rbac.persistence.PermissionRepository;
import com.asseterp.asset.rbac.persistence.RoleRepository;
import com.asseterp.asset.rbac.persistence.UserRoleAssignmentRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.CommonRoles;
import com.asseterp.common.security.PermissionCodes;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RoleService {

    private static final Set<String> ALLOWED_SORT_FIELDS =
            Set.of("id", "name", "displayName", "actorCategory", "createdAt");
    private static final Sort DEFAULT_SORT =
            Sort.by(Sort.Direction.ASC, "id");

    private static final Set<String> REQUIRED_SYSTEM_ADMIN_PERMISSIONS = Set.of(
            PermissionCodes.ROLE_READ,
            PermissionCodes.ROLE_CREATE,
            PermissionCodes.ROLE_UPDATE,
            PermissionCodes.ROLE_DELETE,
            PermissionCodes.ROLE_ASSIGN,
            PermissionCodes.PERMISSION_READ,
            PermissionCodes.USER_ACCOUNT_MANAGE
    );

    private final RoleRepository roleRepository;
    private final PermissionRepository permissionRepository;
    private final UserRoleAssignmentRepository assignmentRepository;
    private final AuditPublisher auditPublisher;
    private DynamicPermissionEvaluator dynamicPermissionEvaluator;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setDynamicPermissionEvaluator(DynamicPermissionEvaluator dynamicPermissionEvaluator) {
        this.dynamicPermissionEvaluator = dynamicPermissionEvaluator;
    }

    public RoleService(
            RoleRepository roleRepository,
            PermissionRepository permissionRepository,
            UserRoleAssignmentRepository assignmentRepository,
            AuditPublisher auditPublisher) {
        this.roleRepository = roleRepository;
        this.permissionRepository = permissionRepository;
        this.assignmentRepository = assignmentRepository;
        this.auditPublisher = auditPublisher;
    }

    @Transactional(readOnly = true)
    public List<PermissionResponse> listPermissions(
            PermissionModule module,
            PermissionActionType actionType) {
        List<Permission> list;
        if (module != null) {
            list = permissionRepository.findByModuleOrderByCodeAsc(module);
        } else if (actionType != null) {
            list = permissionRepository.findByActionTypeOrderByModuleAscCodeAsc(actionType);
        } else {
            list = permissionRepository.findAllByOrderByModuleAscCodeAsc();
        }
        return list.stream()
                .filter(p -> actionType == null || p.getActionType() == actionType)
                .map(PermissionResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<RoleResponse> searchRoles(
            String query,
            ActorCategory actorCategory,
            String permissionCode,
            Boolean active,
            Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String cleanQuery = query != null && !query.isBlank() ? query.trim().toLowerCase(Locale.ROOT) : null;
        String cleanPerm = permissionCode != null && !permissionCode.isBlank()
                ? permissionCode.trim().toUpperCase(Locale.ROOT) : null;

        Specification<Role> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (actorCategory != null) {
                predicates.add(cb.equal(root.get("actorCategory"), actorCategory));
            }
            if (active != null) {
                predicates.add(cb.equal(root.get("active"), active));
            }
            if (cleanQuery != null) {
                String pattern = "%" + cleanQuery + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), pattern),
                        cb.like(cb.lower(root.get("displayName")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("description"), "")), pattern)));
            }
            if (cleanPerm != null) {
                Join<Role, Permission> permJoin = root.join("permissions");
                predicates.add(cb.equal(cb.upper(permJoin.get("code")), cleanPerm));
                if (cq != null) {
                    cq.distinct(true);
                }
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<Role> page = roleRepository.findAll(spec, validated);
        List<Long> ids = page.getContent().stream().map(Role::getId).toList();
        if (ids.isEmpty()) {
            return PageResponse.from(page.map(r -> RoleResponse.from(r, 0L)));
        }

        Map<Long, Role> detailedById = roleRepository.findByIdIn(ids).stream()
                .collect(Collectors.toMap(Role::getId, Function.identity()));
        Map<Long, Long> countsByRole = new HashMap<>();
        for (Object[] row : assignmentRepository.countAssignmentsByRoleIds(ids)) {
            countsByRole.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
        }

        Page<RoleResponse> mapped = page.map(r -> {
            Role detailed = detailedById.getOrDefault(r.getId(), r);
            return RoleResponse.from(detailed, countsByRole.getOrDefault(r.getId(), 0L));
        });
        return PageResponse.from(mapped);
    }

    @Transactional(readOnly = true)
    public RoleDetailResponse getRole(Long id) {
        Role role = roleRepository.findWithPermissionsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Role not found with id: " + id));
        List<AssignedUserSummary> assignedUsers = assignmentRepository.findByRoleIdOrderByAssignedAtDesc(id)
                .stream()
                .map(AssignedUserSummary::from)
                .toList();
        return RoleDetailResponse.from(role, assignedUsers);
    }

    @Transactional
    public RoleResponse createRole(CreateRoleRequest request) {
        String normalizedName = Role.normalizeName(request.name());
        if (CommonRoles.INTERNAL_SERVICE.equals(normalizedName)) {
            throw new BusinessRuleException(
                    "RESERVED_ROLE_NAME",
                    HttpStatus.BAD_REQUEST,
                    "INTERNAL_SERVICE is reserved and cannot be created as an interactive role.");
        }
        if (roleRepository.existsByNameIgnoreCase(normalizedName)) {
            throw new ResourceConflictException(
                    "ROLE_NAME_EXISTS",
                    "Role with name '" + normalizedName + "' already exists.");
        }

        List<Permission> resolvedPermissions = resolveAndValidatePermissions(
                request.actorCategory(),
                false,
                request.permissionCodes());

        boolean active = request.active() == null || request.active();
        try {
            Role created = roleRepository.saveAndFlush(Role.createCustom(
                    normalizedName,
                    request.displayName(),
                    request.actorCategory(),
                    request.description(),
                    active,
                    resolvedPermissions));
            auditPublisher.publish("ROLE", created.getId(), "CREATE_ROLE", Map.of(
                    "roleName", created.getName(),
                    "actorCategory", created.getActorCategory().name(),
                    "permissionCount", created.getPermissions().size()));
            if (dynamicPermissionEvaluator != null) {
                dynamicPermissionEvaluator.invalidateCache();
            }
            return RoleResponse.from(created, 0L);
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "ROLE_NAME_EXISTS",
                    "Role with name '" + normalizedName + "' already exists.");
        }
    }

    @Transactional
    public RoleResponse updateRole(Long id, UpdateRoleRequest request) {
        Role role = roleRepository.findWithPermissionsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Role not found with id: " + id));

        boolean active = request.active() == null ? role.isActive() : request.active();
        if (role.isSystemRole() && !active) {
            throw new ResourceConflictException(
                    "SYSTEM_ROLE_PROTECTED",
                    "Protected system role '" + role.getName() + "' cannot be deactivated.");
        }

        List<Permission> resolvedPermissions = resolveAndValidatePermissions(
                role.getActorCategory(),
                role.isSystemRole(),
                request.permissionCodes());

        role.updateDetails(request.displayName(), request.description(), active, resolvedPermissions);
        Role saved = roleRepository.saveAndFlush(role);
        long assignedCount = assignmentRepository.countByRoleId(saved.getId());

        auditPublisher.publish("ROLE", saved.getId(), "UPDATE_ROLE", Map.of(
                "roleName", saved.getName(),
                "actorCategory", saved.getActorCategory().name(),
                "permissionCount", saved.getPermissions().size()));
        if (dynamicPermissionEvaluator != null) {
            dynamicPermissionEvaluator.invalidateCache();
        }

        return RoleResponse.from(saved, assignedCount);
    }

    @Transactional
    public void deleteRole(Long id) {
        Role role = roleRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Role not found with id: " + id));
        if (role.isSystemRole()) {
            throw new ResourceConflictException(
                    "SYSTEM_ROLE_PROTECTED",
                    "Protected system role '" + role.getName() + "' cannot be deleted.");
        }
        long assignedCount = assignmentRepository.countByRoleId(id);
        if (assignedCount > 0) {
            throw new ResourceConflictException(
                    "ROLE_IN_USE",
                    "Role '" + role.getName() + "' is currently assigned to " + assignedCount
                            + " user(s). Unassign all users before deleting.");
        }

        String roleName = role.getName();
        roleRepository.delete(role);
        roleRepository.flush();

        auditPublisher.publish("ROLE", id, "DELETE_ROLE", Map.of("roleName", roleName));
        if (dynamicPermissionEvaluator != null) {
            dynamicPermissionEvaluator.invalidateCache();
        }
    }

    private List<Permission> resolveAndValidatePermissions(
            ActorCategory actorCategory,
            boolean isSystemRole,
            List<String> requestedCodes) {
        Set<String> normalizedCodes = new LinkedHashSet<>();
        if (requestedCodes != null) {
            for (String code : requestedCodes) {
                if (code != null && !code.isBlank()) {
                    normalizedCodes.add(code.trim().toUpperCase(Locale.ROOT));
                }
            }
        }

        List<Permission> matched = normalizedCodes.isEmpty()
                ? List.of()
                : permissionRepository.findByCodeIn(normalizedCodes);
        if (matched.size() != normalizedCodes.size()) {
            Set<String> found = matched.stream().map(Permission::getCode).collect(Collectors.toSet());
            List<String> unknown = normalizedCodes.stream().filter(c -> !found.contains(c)).toList();
            throw new BusinessRuleException(
                    "UNKNOWN_PERMISSION",
                    HttpStatus.BAD_REQUEST,
                    "Unknown permission code(s): " + String.join(", ", unknown));
        }

        if (actorCategory == ActorCategory.AUDITOR) {
            List<String> nonRead = matched.stream()
                    .filter(p -> !p.isReadOnlySafe())
                    .map(Permission::getCode)
                    .toList();
            if (!nonRead.isEmpty()) {
                throw new BusinessRuleException(
                        "AUDITOR_READ_ONLY_VIOLATION",
                        HttpStatus.BAD_REQUEST,
                        "Roles under AUDITOR actor category must remain strictly read-only. Disallowed permissions: "
                                + String.join(", ", nonRead));
            }
        }

        if (actorCategory != ActorCategory.SYSTEM_ADMIN) {
            List<String> criticalCodes = matched.stream()
                    .filter(Permission::isCritical)
                    .map(Permission::getCode)
                    .toList();
            if (!criticalCodes.isEmpty()) {
                throw new ForbiddenOperationException(
                        "PRIVILEGE_ESCALATION_BLOCKED",
                        "Critical administrative permissions cannot be granted to actor category "
                                + actorCategory + ": " + String.join(", ", criticalCodes));
            }
        }

        if (isSystemRole && actorCategory == ActorCategory.SYSTEM_ADMIN) {
            Set<String> granted = matched.stream().map(Permission::getCode).collect(Collectors.toSet());
            List<String> missingCritical = REQUIRED_SYSTEM_ADMIN_PERMISSIONS.stream()
                    .filter(req -> !granted.contains(req))
                    .toList();
            if (!missingCritical.isEmpty()) {
                throw new ResourceConflictException(
                        "CRITICAL_ADMIN_PERMISSION_REQUIRED",
                        "Cannot remove mandatory governance permissions from SYSTEM_ADMIN: "
                                + String.join(", ", missingCritical));
            }
        }

        return matched;
    }
}

