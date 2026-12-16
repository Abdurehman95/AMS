package com.asseterp.asset.rbac.application;

import com.asseterp.asset.rbac.api.dto.EffectiveAccessResponse;
import com.asseterp.asset.rbac.domain.ActorCategory;
import com.asseterp.asset.rbac.domain.Permission;
import com.asseterp.asset.rbac.domain.Role;
import com.asseterp.asset.rbac.domain.UserRoleAssignment;
import com.asseterp.asset.rbac.persistence.RoleRepository;
import com.asseterp.asset.rbac.persistence.UserRoleAssignmentRepository;
import com.asseterp.common.security.CommonRoles;
import com.asseterp.common.security.DefaultRolePermissions;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Resolves effective permissions and actor categories from PostgreSQL roles & permission grants
 * matching the authenticated caller's Keycloak realm roles.
 */
@Service
public class DynamicPermissionEvaluator {

    private final RoleRepository roleRepository;
    private final UserRoleAssignmentRepository userRoleAssignmentRepository;

    public DynamicPermissionEvaluator(
            RoleRepository roleRepository,
            UserRoleAssignmentRepository userRoleAssignmentRepository) {
        this.roleRepository = roleRepository;
        this.userRoleAssignmentRepository = userRoleAssignmentRepository;
    }

    @Transactional(readOnly = true)
    public boolean hasPermission(Authentication authentication, String permissionCode) {
        if (authentication == null || !authentication.isAuthenticated() || permissionCode == null) {
            return false;
        }
        if (SecuritySubjectUtils.hasRole(authentication, CommonRoles.INTERNAL_SERVICE)) {
            return true;
        }
        EffectiveAccessResponse access = resolveAccess(authentication);
        return access.permissions().contains(permissionCode);
    }

    @Transactional(readOnly = true)
    public boolean hasAnyPermission(Authentication authentication, String... permissionCodes) {
        if (authentication == null || !authentication.isAuthenticated() || permissionCodes == null) {
            return false;
        }
        if (SecuritySubjectUtils.hasRole(authentication, CommonRoles.INTERNAL_SERVICE)) {
            return true;
        }
        EffectiveAccessResponse access = resolveAccess(authentication);
        for (String code : permissionCodes) {
            if (access.permissions().contains(code)) {
                return true;
            }
        }
        return false;
    }

    @Transactional(readOnly = true)
    public EffectiveAccessResponse resolveAccess(Authentication authentication) {
        String subject = authentication != null ? authentication.getName() : null;
        List<String> tokenRoles = SecuritySubjectUtils.extractRoleNames(authentication);
        Set<String> directPermAuthorities = new LinkedHashSet<>();
        if (authentication != null) {
            for (GrantedAuthority ga : authentication.getAuthorities()) {
                String auth = ga.getAuthority();
                if (auth != null && auth.startsWith("PERM_")) {
                    directPermAuthorities.add(auth.substring("PERM_".length()));
                }
            }
        }

        EffectiveAccessResponse byRoles = resolveForRoleNamesAndSubject(tokenRoles, subject);
        if (!directPermAuthorities.isEmpty()) {
            Set<String> merged = new LinkedHashSet<>(byRoles.permissions());
            merged.addAll(directPermAuthorities);
            boolean custodianOnly = byRoles.custodianOnly()
                    && merged.stream().noneMatch(DefaultRolePermissions.BROAD_READ_PERMISSIONS::contains);
            return new EffectiveAccessResponse(
                    byRoles.subjectId(),
                    byRoles.roles(),
                    byRoles.actorCategories(),
                    List.copyOf(merged),
                    custodianOnly);
        }
        return byRoles;
    }

    @Transactional(readOnly = true)
    public EffectiveAccessResponse resolveForRoleNamesAndSubject(
            Collection<String> rawRoleNames,
            String subjectId) {
        Set<String> upperNames = new LinkedHashSet<>();
        if (rawRoleNames != null) {
            for (String role : rawRoleNames) {
                if (role != null && !role.isBlank()) {
                    String trimmed = role.trim();
                    String normalized = trimmed.startsWith("ROLE_")
                            ? trimmed.substring("ROLE_".length())
                            : trimmed;
                    upperNames.add(normalized.toUpperCase(Locale.ROOT));
                }
            }
        }

        // Include explicit DB role assignments for the subject only if the user already holds
        // at least one application role in Keycloak OR if token roles matched nothing yet.
        // Wait: to guarantee revoked Keycloak roles are NOT re-granted silently, resolve
        // strictly against the verified token roles when token roles are present.
        Set<String> resolvedRoleNames = new LinkedHashSet<>();
        Set<ActorCategory> resolvedActors = new LinkedHashSet<>();
        Set<String> resolvedPermissions = new LinkedHashSet<>();

        if (!upperNames.isEmpty()) {
            List<Role> matchedRoles = roleRepository.findActiveWithPermissionsByUpperNames(upperNames);
            for (Role role : matchedRoles) {
                resolvedRoleNames.add(role.getName());
                resolvedActors.add(role.getActorCategory());
                for (Permission perm : role.getPermissions()) {
                    resolvedPermissions.add(perm.getCode());
                }
            }
        } else if (subjectId != null && !subjectId.isBlank()) {
            List<UserRoleAssignment> assignments =
                    userRoleAssignmentRepository.findByKeycloakUserIdOrderByAssignedAtDesc(subjectId);
            // Deliberately do NOT auto-grant DB roles when JWT contains zero roles
            // so users with no Keycloak roles remain rejected (defense in depth).
            if (assignments.isEmpty()) {
                return new EffectiveAccessResponse(subjectId, List.of(), List.of(), List.of(), false);
            }
        }

        boolean hasCustodianActor = resolvedActors.contains(ActorCategory.DEPARTMENT_CUSTODIAN);
        boolean hasBroadPrivilege = resolvedActors.stream().anyMatch(a -> a != ActorCategory.DEPARTMENT_CUSTODIAN)
                || resolvedPermissions.stream().anyMatch(DefaultRolePermissions.BROAD_READ_PERMISSIONS::contains);
        boolean custodianOnly = hasCustodianActor && !hasBroadPrivilege;

        return new EffectiveAccessResponse(
                subjectId,
                List.copyOf(resolvedRoleNames),
                List.copyOf(resolvedActors),
                List.copyOf(resolvedPermissions),
                custodianOnly);
    }

    @Transactional(readOnly = true)
    public boolean isCustodianOnly(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            return false;
        }
        if (SecuritySubjectUtils.hasRole(authentication, CommonRoles.INTERNAL_SERVICE)) {
            return false;
        }
        return resolveAccess(authentication).custodianOnly();
    }
}

