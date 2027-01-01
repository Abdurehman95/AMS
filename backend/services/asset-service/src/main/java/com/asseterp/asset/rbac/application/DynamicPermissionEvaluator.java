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
import java.time.Instant;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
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

    private static final long CACHE_TTL_SECONDS = 3L;
    private static final int MAX_CACHE_ENTRIES = 512;

    private final RoleRepository roleRepository;
    private final UserRoleAssignmentRepository userRoleAssignmentRepository;
    private final ConcurrentHashMap<List<String>, CachedRoleAccess> roleAccessCache = new ConcurrentHashMap<>();

    public DynamicPermissionEvaluator(
            RoleRepository roleRepository,
            UserRoleAssignmentRepository userRoleAssignmentRepository) {
        this.roleRepository = roleRepository;
        this.userRoleAssignmentRepository = userRoleAssignmentRepository;
    }

    public void invalidateCache() {
        roleAccessCache.clear();
    }

    @Transactional(readOnly = true)
    public boolean hasPermission(Authentication authentication, String permissionCode) {
        if (authentication == null || !authentication.isAuthenticated() || permissionCode == null) {
            return false;
        }
        if (SecuritySubjectUtils.hasRole(authentication, CommonRoles.INTERNAL_SERVICE)) {
            return true;
        }
        Set<String> preResolved = extractPreResolvedPermissions(authentication);
        if (!preResolved.isEmpty() || hasPreResolvedActorAuthorities(authentication)) {
            return preResolved.contains(permissionCode);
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
        Set<String> preResolved = extractPreResolvedPermissions(authentication);
        if (!preResolved.isEmpty() || hasPreResolvedActorAuthorities(authentication)) {
            for (String code : permissionCodes) {
                if (preResolved.contains(code)) {
                    return true;
                }
            }
            return false;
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
        Set<String> directPermAuthorities = extractPreResolvedPermissions(authentication);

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

        // Deliberately do NOT auto-grant DB roles when JWT contains zero roles
        // so users with no Keycloak roles remain rejected (defense in depth).
        if (upperNames.isEmpty()) {
            return new EffectiveAccessResponse(subjectId, List.of(), List.of(), List.of(), false);
        }

        List<String> cacheKey = upperNames.stream().sorted().toList();
        Instant now = Instant.now();
        CachedRoleAccess cached = roleAccessCache.get(cacheKey);
        if (cached != null && now.isBefore(cached.expiresAt())) {
            return new EffectiveAccessResponse(
                    subjectId, cached.roleNames(), cached.actorCategories(),
                    cached.permissions(), cached.custodianOnly());
        }

        Set<String> resolvedRoleNames = new LinkedHashSet<>();
        Set<ActorCategory> resolvedActors = new LinkedHashSet<>();
        Set<String> resolvedPermissions = new LinkedHashSet<>();

        List<Role> matchedRoles = roleRepository.findActiveWithPermissionsByUpperNames(upperNames);
        for (Role role : matchedRoles) {
            resolvedRoleNames.add(role.getName());
            resolvedActors.add(role.getActorCategory());
            for (Permission perm : role.getPermissions()) {
                resolvedPermissions.add(perm.getCode());
            }
        }

        boolean hasCustodianActor = resolvedActors.contains(ActorCategory.DEPARTMENT_CUSTODIAN);
        boolean hasBroadPrivilege = resolvedActors.stream().anyMatch(a -> a != ActorCategory.DEPARTMENT_CUSTODIAN)
                || resolvedPermissions.stream().anyMatch(DefaultRolePermissions.BROAD_READ_PERMISSIONS::contains);
        boolean custodianOnly = hasCustodianActor && !hasBroadPrivilege;

        CachedRoleAccess entry = new CachedRoleAccess(
                List.copyOf(resolvedRoleNames),
                List.copyOf(resolvedActors),
                List.copyOf(resolvedPermissions),
                custodianOnly,
                now.plusSeconds(CACHE_TTL_SECONDS));
        if (roleAccessCache.size() >= MAX_CACHE_ENTRIES) {
            roleAccessCache.entrySet().removeIf(e -> now.isAfter(e.getValue().expiresAt()));
            if (roleAccessCache.size() >= MAX_CACHE_ENTRIES) {
                roleAccessCache.clear();
            }
        }
        roleAccessCache.put(cacheKey, entry);

        return new EffectiveAccessResponse(
                subjectId, entry.roleNames(), entry.actorCategories(),
                entry.permissions(), entry.custodianOnly());
    }

    @Transactional(readOnly = true)
    public boolean isCustodianOnly(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            return false;
        }
        if (SecuritySubjectUtils.hasRole(authentication, CommonRoles.INTERNAL_SERVICE)) {
            return false;
        }
        if (hasPreResolvedActorAuthorities(authentication)) {
            Set<String> actors = new LinkedHashSet<>();
            Set<String> perms = new LinkedHashSet<>();
            for (GrantedAuthority ga : authentication.getAuthorities()) {
                String value = ga.getAuthority();
                if (value == null) continue;
                if (value.startsWith("ACTOR_")) {
                    actors.add(value.substring("ACTOR_".length()));
                } else if (value.startsWith("PERM_")) {
                    perms.add(value.substring("PERM_".length()));
                }
            }
            boolean hasCustodianActor = actors.contains(ActorCategory.DEPARTMENT_CUSTODIAN.name());
            boolean hasBroadPrivilege = actors.stream().anyMatch(a -> !ActorCategory.DEPARTMENT_CUSTODIAN.name().equals(a))
                    || perms.stream().anyMatch(DefaultRolePermissions.BROAD_READ_PERMISSIONS::contains);
            return hasCustodianActor && !hasBroadPrivilege;
        }
        return resolveAccess(authentication).custodianOnly();
    }

    private static Set<String> extractPreResolvedPermissions(Authentication authentication) {
        Set<String> direct = new LinkedHashSet<>();
        if (authentication == null) {
            return direct;
        }
        for (GrantedAuthority ga : authentication.getAuthorities()) {
            String value = ga.getAuthority();
            if (value != null && value.startsWith("PERM_")) {
                direct.add(value.substring("PERM_".length()));
            }
        }
        return direct;
    }

    private static boolean hasPreResolvedActorAuthorities(Authentication authentication) {
        if (authentication == null) {
            return false;
        }
        for (GrantedAuthority ga : authentication.getAuthorities()) {
            String value = ga.getAuthority();
            if (value != null && value.startsWith("ACTOR_")) {
                return true;
            }
        }
        return false;
    }

    private record CachedRoleAccess(
            List<String> roleNames,
            List<ActorCategory> actorCategories,
            List<String> permissions,
            boolean custodianOnly,
            Instant expiresAt) {
    }
}

