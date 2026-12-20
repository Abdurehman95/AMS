package com.asseterp.asset.user.api;

import com.asseterp.asset.user.api.dto.UpdateUserDepartmentAssociationRequest;
import com.asseterp.asset.user.api.dto.UserDepartmentSummaryResponse;
import com.asseterp.asset.user.application.UserAccountAdminService;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/users")
public class UserAccountAdminController {

    private final UserAccountAdminService userAccountAdminService;

    public UserAccountAdminController(UserAccountAdminService userAccountAdminService) {
        this.userAccountAdminService = userAccountAdminService;
    }

    @GetMapping("/directory")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'USER_ACCOUNT_MANAGE', 'EMPLOYEE_MANAGE', 'ROLE_ASSIGN')")
    public ApiResponse<List<UserDepartmentSummaryResponse>> directory() {
        return ApiResponse.ok(
                "User directory retrieved",
                userAccountAdminService.listUserDirectory(),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PutMapping("/{keycloakUserId}/association")
    @PreAuthorize("@authz.hasPermission(authentication, 'USER_ACCOUNT_MANAGE')")
    public ApiResponse<UserDepartmentSummaryResponse> updateAssociation(
            @PathVariable String keycloakUserId,
            @Valid @RequestBody UpdateUserDepartmentAssociationRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "User department association updated",
                userAccountAdminService.updateUserAssociation(keycloakUserId, request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

