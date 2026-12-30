package com.asseterp.asset.assignment.api;

import com.asseterp.asset.assignment.api.dto.AssignmentPolicyDtos.AssignmentExceptionResponse;
import com.asseterp.asset.assignment.api.dto.AssignmentPolicyDtos.CreateAssignmentExceptionRequest;
import com.asseterp.asset.assignment.api.dto.AssignmentPolicyDtos.DecideAssignmentExceptionRequest;
import com.asseterp.asset.assignment.application.AssignmentPolicyService;
import com.asseterp.asset.assignment.domain.AssignmentExceptionStatus;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.PermissionCodes;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/assignments/exceptions")
public class AssignmentExceptionController {

    private final AssignmentPolicyService policyService;

    public AssignmentExceptionController(AssignmentPolicyService policyService) {
        this.policyService = policyService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.ASSIGNMENT_MANAGE + "')")
    public ApiResponse<AssignmentExceptionResponse> create(
            @Valid @RequestBody CreateAssignmentExceptionRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Assignment limit exception requested",
                policyService.createException(request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("@authz.hasAnyPermission(authentication, '"
            + PermissionCodes.ASSIGNMENT_READ + "', '"
            + PermissionCodes.ASSIGNMENT_EXCEPTION_APPROVE + "')")
    public ApiResponse<PageResponse<AssignmentExceptionResponse>> search(
            @RequestParam(required = false) AssignmentExceptionStatus status,
            @RequestParam(required = false) String custodianSubjectId,
            @RequestParam(required = false) Long categoryId,
            Pageable pageable) {
        return ApiResponse.ok(
                "Assignment limit exceptions retrieved",
                policyService.searchExceptions(status, custodianSubjectId, categoryId, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/pending")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.ASSIGNMENT_EXCEPTION_APPROVE + "')")
    public ApiResponse<PageResponse<AssignmentExceptionResponse>> pending(Pageable pageable) {
        return ApiResponse.ok(
                "Pending assignment limit exceptions retrieved",
                policyService.listPendingExceptions(pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/decision")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.ASSIGNMENT_EXCEPTION_APPROVE + "')")
    public ApiResponse<AssignmentExceptionResponse> decide(
            @PathVariable Long id,
            @Valid @RequestBody DecideAssignmentExceptionRequest request,
            Authentication authentication) {
        String manager = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                Boolean.TRUE.equals(request.approved())
                        ? "Assignment limit exception approved"
                        : "Assignment limit exception rejected",
                policyService.decideException(id, request, manager),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

