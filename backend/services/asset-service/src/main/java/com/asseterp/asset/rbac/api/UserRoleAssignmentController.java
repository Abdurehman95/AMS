package com.asseterp.asset.rbac.api;

import com.asseterp.asset.rbac.api.dto.AssignUserRolesRequest;
import com.asseterp.asset.rbac.api.dto.UserRoleAssignmentResponse;
import com.asseterp.asset.rbac.application.UserRoleAssignmentService;
import com.asseterp.asset.rbac.application.UserRoleAssignmentService.UserRolesUpdatedResult;
import com.asseterp.asset.rbac.domain.ActorCategory;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/role-assignments")
public class UserRoleAssignmentController {

    private final UserRoleAssignmentService assignmentService;

    public UserRoleAssignmentController(UserRoleAssignmentService assignmentService) {
        this.assignmentService = assignmentService;
    }

    @GetMapping
    @PreAuthorize("@authz.hasPermission(authentication, 'ROLE_READ')")
    public ApiResponse<PageResponse<UserRoleAssignmentResponse>> list(
            @RequestParam(required = false) ActorCategory actorCategory,
            @RequestParam(required = false) Long roleId,
            @RequestParam(required = false) String keycloakUserId,
            Pageable pageable) {
        return ApiResponse.ok(
                "User role assignments retrieved",
                assignmentService.listAssignments(actorCategory, roleId, keycloakUserId, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/users/{keycloakUserId}")
    @PreAuthorize("@authz.hasPermission(authentication, 'ROLE_READ')")
    public ApiResponse<List<UserRoleAssignmentResponse>> getForUser(@PathVariable String keycloakUserId) {
        return ApiResponse.ok(
                "User role assignments retrieved",
                assignmentService.getUserAssignments(keycloakUserId),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PutMapping("/users/{keycloakUserId}")
    @PreAuthorize("@authz.hasPermission(authentication, 'ROLE_ASSIGN')")
    public ApiResponse<UserRolesUpdatedResult> assignForUser(
            @PathVariable String keycloakUserId,
            @RequestBody AssignUserRolesRequest request,
            Authentication authentication) {
        String caller = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "User roles updated",
                assignmentService.assignUserRoles(keycloakUserId, request, caller),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

