package com.asseterp.asset.offboarding.api.dto;

import com.asseterp.asset.offboarding.domain.DeactivationAttemptOutcome;
import com.asseterp.asset.offboarding.domain.DeactivationTaskStatus;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class OffboardingDeactivationDtos {

    private OffboardingDeactivationDtos() {
    }

    public record DeactivationTaskResponse(
            Long id,
            String taskReference,
            Long offboardingChecklistId,
            String checklistReference,
            Long employeeId,
            String employeeCode,
            String employeeName,
            Long departmentId,
            String departmentCode,
            String departmentName,
            String keycloakUserId,
            String username,
            String email,
            Instant checklistClosedAt,
            String checklistClosedBySubjectId,
            DeactivationTaskStatus status,
            boolean inProgress,
            boolean alreadyDisabled,
            int attemptCount,
            Instant completedAt,
            String completedBySubjectId,
            Instant lastAttemptAt,
            String lastAttemptBySubjectId,
            String failureReason,
            Instant createdAt,
            long version) {
    }

    public record DeactivationTaskDetailResponse(
            DeactivationTaskResponse task,
            OffboardingDtos.OffboardingChecklistResponse checklist,
            List<DeactivationAttemptResponse> attempts) {
    }

    public record DeactivationAttemptResponse(
            Long id,
            Long taskId,
            int attemptNumber,
            String attemptedBySubjectId,
            DeactivationAttemptOutcome outcome,
            String errorMessage,
            Instant startedAt,
            Instant finishedAt) {
    }

    public record StartAttemptResponse(
            Long attemptId,
            int attemptNumber,
            Long taskId,
            String taskReference,
            String keycloakUserId,
            String username,
            String employeeName,
            DeactivationTaskStatus status) {
    }

    @JsonIgnoreProperties(ignoreUnknown = false)
    public record CompleteAttemptRequest(
            @NotNull Boolean succeeded,
            Boolean alreadyDisabled,
            @Size(max = 2000) String errorMessage) {
    }

    public record DeactivationSummaryResponse(
            long pendingCount,
            long completedCount,
            long failedCount,
            long unreadNotificationCount) {
    }

    public record AdminNotificationResponse(
            Long id,
            String recipientRole,
            String notificationType,
            Long taskId,
            String title,
            String message,
            String linkHref,
            Instant readAt,
            String readBySubjectId,
            Instant createdAt) {
    }
}

