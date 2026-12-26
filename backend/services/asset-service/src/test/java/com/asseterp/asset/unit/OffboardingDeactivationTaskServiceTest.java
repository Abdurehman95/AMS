package com.asseterp.asset.unit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.persistence.EmployeeRepository;
import com.asseterp.asset.offboarding.api.dto.OffboardingDeactivationDtos.CompleteAttemptRequest;
import com.asseterp.asset.offboarding.application.OffboardingDeactivationTaskService;
import com.asseterp.asset.offboarding.domain.AdminNotification;
import com.asseterp.asset.offboarding.domain.DeactivationAttemptOutcome;
import com.asseterp.asset.offboarding.domain.DeactivationTaskStatus;
import com.asseterp.asset.offboarding.domain.OffboardingChecklist;
import com.asseterp.asset.offboarding.domain.OffboardingDeactivationAttempt;
import com.asseterp.asset.offboarding.domain.OffboardingDeactivationTask;
import com.asseterp.asset.offboarding.persistence.AdminNotificationRepository;
import com.asseterp.asset.offboarding.persistence.OffboardingDeactivationAttemptRepository;
import com.asseterp.asset.offboarding.persistence.OffboardingDeactivationTaskRepository;
import com.asseterp.asset.user.domain.UserAccount;
import com.asseterp.asset.user.domain.UserAccountStatus;
import com.asseterp.asset.user.persistence.UserAccountRepository;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class OffboardingDeactivationTaskServiceTest {

    private final OffboardingDeactivationTaskRepository taskRepository = mock(OffboardingDeactivationTaskRepository.class);
    private final OffboardingDeactivationAttemptRepository attemptRepository = mock(OffboardingDeactivationAttemptRepository.class);
    private final AdminNotificationRepository notificationRepository = mock(AdminNotificationRepository.class);
    private final EmployeeRepository employeeRepository = mock(EmployeeRepository.class);
    private final UserAccountRepository userAccountRepository = mock(UserAccountRepository.class);
    private final OperationalActivityService activityService = mock(OperationalActivityService.class);
    private final BusinessIdentifierGenerator identifierGenerator = mock(BusinessIdentifierGenerator.class);

    private final OffboardingDeactivationTaskService service = new OffboardingDeactivationTaskService(
            taskRepository,
            attemptRepository,
            notificationRepository,
            employeeRepository,
            userAccountRepository,
            activityService,
            identifierGenerator);

    @Test
    void createForClosedChecklistGeneratesSingleTaskAndNotificationIdempotently() {
        Department dept = Department.create("IT", "Information Technology", null);
        ReflectionTestUtils.setField(dept, "id", 1L);
        OffboardingChecklist checklist = OffboardingChecklist.initiate("OFF-12345678", "kc-user-1", dept, "officer-1", null);
        ReflectionTestUtils.setField(checklist, "id", 10L);
        checklist.close("officer-1", "All returned");

        when(taskRepository.findByOffboardingChecklistId(10L)).thenReturn(Optional.empty());
        when(employeeRepository.findWithDepartmentByKeycloakUserId("kc-user-1")).thenReturn(Optional.empty());
        when(userAccountRepository.findByKeycloakUserId("kc-user-1")).thenReturn(Optional.empty());
        when(identifierGenerator.nextId(anyString(), anyString())).thenReturn("DTK-0001");
        when(taskRepository.saveAndFlush(any(OffboardingDeactivationTask.class)))
                .thenAnswer(inv -> {
                    OffboardingDeactivationTask t = inv.getArgument(0);
                    ReflectionTestUtils.setField(t, "id", 50L);
                    return t;
                });
        when(notificationRepository.existsByTaskIdAndNotificationType(50L, "OFFBOARDING_DEACTIVATION_TASK"))
                .thenReturn(false);
        when(notificationRepository.saveAndFlush(any(AdminNotification.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        OffboardingDeactivationTask created = service.createForClosedChecklist(checklist, "officer-1");
        assertThat(created.getTaskReference()).isEqualTo("DTK-0001");
        assertThat(created.getStatus()).isEqualTo(DeactivationTaskStatus.PENDING_DEACTIVATION);
        verify(notificationRepository).saveAndFlush(any(AdminNotification.class));

        // Second call returns existing without duplicating
        when(taskRepository.findByOffboardingChecklistId(10L)).thenReturn(Optional.of(created));
        OffboardingDeactivationTask second = service.createForClosedChecklist(checklist, "officer-1");
        assertThat(second.getId()).isEqualTo(50L);
    }

    @Test
    void failedAttemptMarksTaskFailedAndAllowsRetryWithoutCreatingNewTask() {
        OffboardingDeactivationTask task = OffboardingDeactivationTask.createPending(
                "DTK-0002", 11L, "OFF-AAAAAAAA", 1L, "EMP-0001", "Abebe Kebede",
                1L, "IT", "IT", "kc-emp-1", "abebe", "abebe@example.com",
                java.time.Instant.now(), "officer-1");
        ReflectionTestUtils.setField(task, "id", 60L);

        OffboardingDeactivationAttempt attempt = OffboardingDeactivationAttempt.start(60L, 1, "admin-1");
        ReflectionTestUtils.setField(attempt, "id", 101L);

        when(taskRepository.findByIdForUpdate(60L)).thenReturn(Optional.of(task));
        when(attemptRepository.findById(101L)).thenReturn(Optional.of(attempt));
        when(taskRepository.saveAndFlush(any(OffboardingDeactivationTask.class))).thenAnswer(inv -> inv.getArgument(0));
        when(attemptRepository.saveAndFlush(any(OffboardingDeactivationAttempt.class))).thenAnswer(inv -> inv.getArgument(0));

        var failed = service.completeAttempt(
                60L, 101L, new CompleteAttemptRequest(false, false, "Keycloak timeout"), "admin-1");

        assertThat(failed.status()).isEqualTo(DeactivationTaskStatus.FAILED);
        assertThat(failed.failureReason()).isEqualTo("Keycloak timeout");
        assertThat(attempt.getOutcome()).isEqualTo(DeactivationAttemptOutcome.FAILED);

        // Retry allowed
        var retry = service.startAttempt(60L, "admin-1");
        assertThat(retry.attemptNumber()).isEqualTo(1); // mock saved task keeps incremented value = 1
        assertThat(task.isInProgress()).isTrue();

        // Concurrent duplicate start blocked
        assertThatThrownBy(() -> service.startAttempt(60L, "admin-2"))
                .isInstanceOf(ResourceConflictException.class);
        verify(userAccountRepository, never()).saveAndFlush(any(UserAccount.class));
    }

    @Test
    void alreadyDisabledAccountReconcilesTaskCompletedAndDeactivatesLocalAccount() {
        OffboardingDeactivationTask task = OffboardingDeactivationTask.createPending(
                "DTK-0003", 12L, "OFF-BBBBBBBB", 2L, "EMP-0002", "Sara Alemu",
                1L, "IT", "IT", "kc-emp-2", "sara", "sara@example.com",
                java.time.Instant.now(), "officer-1");
        ReflectionTestUtils.setField(task, "id", 70L);
        OffboardingDeactivationAttempt attempt = OffboardingDeactivationAttempt.start(70L, 1, "admin-1");
        ReflectionTestUtils.setField(attempt, "id", 102L);
        UserAccount ua = UserAccount.create("kc-emp-2", "sara", "sara@example.com", "Sara Alemu");

        when(taskRepository.findByIdForUpdate(70L)).thenReturn(Optional.of(task));
        when(attemptRepository.findById(102L)).thenReturn(Optional.of(attempt));
        when(taskRepository.saveAndFlush(any(OffboardingDeactivationTask.class))).thenAnswer(inv -> inv.getArgument(0));
        when(attemptRepository.saveAndFlush(any(OffboardingDeactivationAttempt.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userAccountRepository.findByKeycloakUserId("kc-emp-2")).thenReturn(Optional.of(ua));
        when(notificationRepository.findByTaskIdAndNotificationType(70L, "OFFBOARDING_DEACTIVATION_TASK"))
                .thenReturn(Optional.empty());

        var res = service.completeAttempt(
                70L, 102L, new CompleteAttemptRequest(true, true, null), "admin-1");

        assertThat(res.status()).isEqualTo(DeactivationTaskStatus.COMPLETED);
        assertThat(res.alreadyDisabled()).isTrue();
        assertThat(attempt.getOutcome()).isEqualTo(DeactivationAttemptOutcome.ALREADY_DISABLED);
        assertThat(ua.getStatus()).isEqualTo(UserAccountStatus.INACTIVE);
    }
}

