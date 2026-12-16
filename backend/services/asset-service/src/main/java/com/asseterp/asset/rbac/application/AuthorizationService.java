package com.asseterp.asset.rbac.application;

import com.asseterp.common.security.CommonRoles;
import com.asseterp.common.security.DefaultRolePermissions;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.util.Set;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.core.Authentication;

/**
 * Security expression handler exposed as `@authz` for `@PreAuthorize` rules across asset-service.
 * Delegates live DB role-permission resolution to {@link DynamicPermissionEvaluator} when available,
 * and falls back cleanly to {@link DefaultRolePermissions} in lightweight {@code @WebMvcTest} slices.
 */
public class AuthorizationService {

    private final ObjectProvider<DynamicPermissionEvaluator> dynamicEvaluatorProvider;

    public AuthorizationService(ObjectProvider<DynamicPermissionEvaluator> dynamicEvaluatorProvider) {
        this.dynamicEvaluatorProvider = dynamicEvaluatorProvider;
    }

    public boolean hasPermission(Authentication authentication, String permissionCode) {
        if (authentication == null || !authentication.isAuthenticated() || permissionCode == null) {
            return false;
        }
        if (SecuritySubjectUtils.hasRole(authentication, CommonRoles.INTERNAL_SERVICE)) {
            return true;
        }
        DynamicPermissionEvaluator evaluator = dynamicEvaluatorProvider.getIfAvailable();
        if (evaluator != null) {
            return evaluator.hasPermission(authentication, permissionCode);
        }
        Set<String> fallback = DefaultRolePermissions.permissionsForRoles(
                SecuritySubjectUtils.extractRoleNames(authentication));
        return fallback.contains(permissionCode);
    }

    public boolean hasAnyPermission(Authentication authentication, String... permissionCodes) {
        if (authentication == null || !authentication.isAuthenticated() || permissionCodes == null) {
            return false;
        }
        if (SecuritySubjectUtils.hasRole(authentication, CommonRoles.INTERNAL_SERVICE)) {
            return true;
        }
        DynamicPermissionEvaluator evaluator = dynamicEvaluatorProvider.getIfAvailable();
        if (evaluator != null) {
            return evaluator.hasAnyPermission(authentication, permissionCodes);
        }
        Set<String> fallback = DefaultRolePermissions.permissionsForRoles(
                SecuritySubjectUtils.extractRoleNames(authentication));
        for (String code : permissionCodes) {
            if (fallback.contains(code)) {
                return true;
            }
        }
        return false;
    }

    public boolean isCustodianOnly(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            return false;
        }
        if (SecuritySubjectUtils.hasRole(authentication, CommonRoles.INTERNAL_SERVICE)) {
            return false;
        }
        DynamicPermissionEvaluator evaluator = dynamicEvaluatorProvider.getIfAvailable();
        if (evaluator != null) {
            return evaluator.isCustodianOnly(authentication);
        }
        boolean isCustodian = SecuritySubjectUtils.hasRole(authentication, CommonRoles.DEPARTMENT_CUSTODIAN);
        Set<String> fallback = DefaultRolePermissions.permissionsForRoles(
                SecuritySubjectUtils.extractRoleNames(authentication));
        boolean broad = fallback.stream().anyMatch(DefaultRolePermissions.BROAD_READ_PERMISSIONS::contains);
        return isCustodian && !broad;
    }
}

