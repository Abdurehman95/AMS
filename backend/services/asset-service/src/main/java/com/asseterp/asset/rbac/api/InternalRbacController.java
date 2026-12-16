package com.asseterp.asset.rbac.api;

import com.asseterp.asset.rbac.api.dto.EffectiveAccessResponse;
import com.asseterp.asset.rbac.application.DynamicPermissionEvaluator;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/internal/v1/roles")
public class InternalRbacController {

    private final DynamicPermissionEvaluator permissionEvaluator;

    public InternalRbacController(DynamicPermissionEvaluator permissionEvaluator) {
        this.permissionEvaluator = permissionEvaluator;
    }

    @GetMapping("/effective-access")
    @PreAuthorize("isAuthenticated()")
    public EffectiveAccessResponse effectiveAccess(
            @RequestParam(required = false) List<String> roles,
            @RequestParam(required = false) String subjectId) {
        return permissionEvaluator.resolveForRoleNamesAndSubject(roles, subjectId);
    }
}

