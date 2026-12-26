package com.asseterp.asset.offboarding.api;

import com.asseterp.asset.offboarding.api.dto.OffboardingDeactivationDtos.AdminNotificationResponse;
import com.asseterp.asset.offboarding.api.dto.OffboardingDeactivationDtos.CompleteAttemptRequest;
import com.asseterp.asset.offboarding.api.dto.OffboardingDeactivationDtos.DeactivationAttemptResponse;
import com.asseterp.asset.offboarding.api.dto.OffboardingDeactivationDtos.DeactivationSummaryResponse;
import com.asseterp.asset.offboarding.api.dto.OffboardingDeactivationDtos.DeactivationTaskDetailResponse;
import com.asseterp.asset.offboarding.api.dto.OffboardingDeactivationDtos.DeactivationTaskResponse;
import com.asseterp.asset.offboarding.api.dto.OffboardingDeactivationDtos.StartAttemptResponse;
import com.asseterp.asset.offboarding.application.OffboardingDeactivationTaskService;
import com.asseterp.asset.offboarding.application.OffboardingService;
import com.asseterp.asset.offboarding.domain.DeactivationTaskStatus;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * SYSTEM_ADMIN-only endpoints for reviewing and executing offboarding account deactivation tasks.
 * Mounted under /api/v1/offboarding-checklists/deactivation-tasks to reuse existing gateway routing.
 */
@RestController
@RequestMapping("/api/v1/offboarding-checklists/deactivation-tasks")
@PreAuthorize("hasRole('SYSTEM_ADMIN')")
public class OffboardingDeactivationTaskController {

    private final OffboardingDeactivationTaskService taskService;
    private final OffboardingService offboardingService;

    public OffboardingDeactivationTaskController(
            OffboardingDeactivationTaskService taskService,
            OffboardingService offboardingService) {
        this.taskService = taskService;
        this.offboardingService = offboardingService;
    }

    @GetMapping
    public ApiResponse<PageResponse<DeactivationTaskResponse>> list(
            @RequestParam(required = false) DeactivationTaskStatus status,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) String query,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.ok(
                "Deactivation tasks retrieved",
                taskService.search(status, departmentId, query, from, to, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/summary")
    public ApiResponse<DeactivationSummaryResponse> summary() {
        return ApiResponse.ok(
                "Deactivation task summary retrieved",
                taskService.getSummary(),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/notifications")
    public ApiResponse<List<AdminNotificationResponse>> notifications() {
        return ApiResponse.ok(
                "Admin notifications retrieved",
                taskService.listNotifications(),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/notifications/{notifId}/read")
    public ApiResponse<AdminNotificationResponse> markNotificationRead(
            @PathVariable Long notifId,
            Authentication authentication) {
        String admin = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Notification marked read",
                taskService.markNotificationRead(notifId, admin),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{taskId}")
    public ApiResponse<DeactivationTaskDetailResponse> detail(
            @PathVariable Long taskId,
            Authentication authentication) {
        DeactivationTaskResponse task = taskService.getById(taskId);
        return ApiResponse.ok(
                "Deactivation task retrieved",
                new DeactivationTaskDetailResponse(
                        task,
                        offboardingService.get(task.offboardingChecklistId(), authentication),
                        taskService.getAttempts(taskId)),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{taskId}/attempts")
    public ApiResponse<List<DeactivationAttemptResponse>> attempts(@PathVariable Long taskId) {
        return ApiResponse.ok(
                "Deactivation attempts retrieved",
                taskService.getAttempts(taskId),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{taskId}/attempts/start")
    public ApiResponse<StartAttemptResponse> startAttempt(
            @PathVariable Long taskId,
            Authentication authentication) {
        String admin = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Deactivation attempt started",
                taskService.startAttempt(taskId, admin),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{taskId}/attempts/{attemptId}/complete")
    public ApiResponse<DeactivationTaskResponse> completeAttempt(
            @PathVariable Long taskId,
            @PathVariable Long attemptId,
            @Valid @RequestBody CompleteAttemptRequest request,
            Authentication authentication) {
        String admin = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Deactivation attempt recorded",
                taskService.completeAttempt(taskId, attemptId, request, admin),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

