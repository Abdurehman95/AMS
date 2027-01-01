package com.asseterp.common.security;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.client.RestClient;

/**
 * Shared dynamic permission evaluator for downstream microservices (`maintenance-service`,
 * `reporting-service`). Resolves live permissions from `asset-service` and fails CLOSED
 * when `asset-service` is unreachable unless {@code allowDefaultFallback} is explicitly enabled
 * (for isolated non-production test environments only).
 */
public class RemotePermissionAuthorizationService {

    private static final Logger log = LoggerFactory.getLogger(RemotePermissionAuthorizationService.class);
    private static final long CACHE_TTL_SECONDS = 3L;
    private static final int MAX_CACHE_ENTRIES = 512;

    private final RestClient restClient;
    private final String assetServiceUrl;
    private final boolean allowDefaultFallback;
    private final ConcurrentHashMap<List<String>, CachedPermissions> cache = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<List<String>, Object> refreshLocks = new ConcurrentHashMap<>();

    public RemotePermissionAuthorizationService(RestClient.Builder restClientBuilder, String assetServiceUrl) {
        this(restClientBuilder, assetServiceUrl, false);
    }

    public RemotePermissionAuthorizationService(
            RestClient.Builder restClientBuilder,
            String assetServiceUrl,
            boolean allowDefaultFallback) {
        this.restClient = restClientBuilder.build();
        this.assetServiceUrl = assetServiceUrl != null ? assetServiceUrl.trim() : "";
        this.allowDefaultFallback = allowDefaultFallback;
    }

    public boolean hasPermission(Authentication authentication, String permissionCode) {
        if (authentication == null || !authentication.isAuthenticated() || permissionCode == null) {
            return false;
        }
        if (SecuritySubjectUtils.hasRole(authentication, CommonRoles.INTERNAL_SERVICE)) {
            return true;
        }
        Set<String> granted = resolvePermissions(authentication);
        return granted.contains(permissionCode);
    }

    public boolean hasAnyPermission(Authentication authentication, String... permissionCodes) {
        if (authentication == null || !authentication.isAuthenticated() || permissionCodes == null) {
            return false;
        }
        if (SecuritySubjectUtils.hasRole(authentication, CommonRoles.INTERNAL_SERVICE)) {
            return true;
        }
        Set<String> granted = resolvePermissions(authentication);
        for (String code : permissionCodes) {
            if (granted.contains(code)) {
                return true;
            }
        }
        return false;
    }

    private Set<String> resolvePermissions(Authentication authentication) {
        Set<String> direct = new LinkedHashSet<>();
        for (GrantedAuthority authority : authentication.getAuthorities()) {
            String value = authority.getAuthority();
            if (value != null && value.startsWith("PERM_")) {
                direct.add(value.substring("PERM_".length()));
            }
        }

        List<String> roleNames = SecuritySubjectUtils.extractRoleNames(authentication);
        if (roleNames.isEmpty()) {
            return direct;
        }

        String token = SecuritySubjectUtils.extractTokenValue(authentication);
        if (assetServiceUrl.isBlank() || token == null || token.isBlank()) {
            if (allowDefaultFallback) {
                direct.addAll(DefaultRolePermissions.permissionsForRoles(roleNames));
            } else {
                log.warn("RBAC lookup skipped (missing asset-service URL or bearer token); failing closed.");
            }
            return direct;
        }

        List<String> cacheKey = roleNames.stream().sorted().distinct().toList();
        CachedPermissions cached = cache.get(cacheKey);
        Instant now = Instant.now();
        if (cached != null && now.isBefore(cached.expiresAt())) {
            direct.addAll(cached.permissions());
            return direct;
        }

        // Single-flight coalescing per sorted role set avoids lookup stampedes on expiry/cold start
        // while keeping the exact 3s RBAC freshness SLA and lock-free reads.
        Object lock = refreshLocks.computeIfAbsent(cacheKey, ignored -> new Object());
        try {
            synchronized (lock) {
                CachedPermissions rechecked = cache.get(cacheKey);
                Instant refreshedNow = Instant.now();
                if (rechecked != null && refreshedNow.isBefore(rechecked.expiresAt())) {
                    direct.addAll(rechecked.permissions());
                    return direct;
                }
                String encodedRoles = cacheKey.stream()
                        .map(r -> "roles=" + URLEncoder.encode(r, StandardCharsets.UTF_8))
                        .collect(Collectors.joining("&"));
                RemoteEffectiveAccessResponse response = restClient.get()
                        .uri(assetServiceUrl + "/internal/v1/roles/effective-access?" + encodedRoles)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .retrieve()
                        .body(RemoteEffectiveAccessResponse.class);
                if (response != null && response.permissions() != null) {
                    Set<String> resolved = Set.copyOf(response.permissions());
                    if (cache.size() >= MAX_CACHE_ENTRIES) {
                        cache.entrySet().removeIf(entry -> refreshedNow.isAfter(entry.getValue().expiresAt()));
                        if (cache.size() >= MAX_CACHE_ENTRIES) {
                            cache.clear();
                        }
                    }
                    cache.put(cacheKey, new CachedPermissions(resolved, refreshedNow.plusSeconds(CACHE_TTL_SECONDS)));
                    direct.addAll(resolved);
                    return direct;
                }
                log.warn("RBAC lookup returned empty payload from asset-service; failing closed.");
            }
        } catch (Exception ex) {
            log.warn("RBAC lookup failed against asset-service ({}); failClosed={}.",
                    ex.getClass().getSimpleName(), !allowDefaultFallback);
            if (allowDefaultFallback) {
                direct.addAll(DefaultRolePermissions.permissionsForRoles(roleNames));
            }
        } finally {
            refreshLocks.remove(cacheKey, lock);
        }

        return direct;
    }

    private record CachedPermissions(Set<String> permissions, Instant expiresAt) {
    }

    private record RemoteEffectiveAccessResponse(
            String subjectId,
            List<String> roles,
            List<String> actorCategories,
            Collection<String> permissions,
            boolean custodianOnly
    ) {
    }
}
