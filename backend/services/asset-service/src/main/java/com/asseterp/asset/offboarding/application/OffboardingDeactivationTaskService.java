package com.asseterp.asset.offboarding.application;

import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.activity.domain.ActivityScope;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.common.audit.AuditResult;
import com.asseterp.asset.config.IdentifierConfig;
import com.asseterp.asset.employee.domain.Employee;
import com.asseterp.asset.employee.persistence.EmployeeRepository;
import com.asseterp.asset.offboarding.api.dto.OffboardingDeactivationDtos.AdminNotificationResponse;
import com.asseterp.asset.offboarding.api.dto.OffboardingDeactivationDtos.CompleteAttemptRequest;
import com.asseterp.asset.offboarding.api.dto.OffboardingDeactivationDtos.DeactivationAttemptResponse;
import com.asseterp.asset.offboarding.api.dto.OffboardingDeactivationDtos.DeactivationSummaryResponse;
import com.asseterp.asset.offboarding.api.dto.OffboardingDeactivationDtos.DeactivationTaskResponse;
import com.asseterp.asset.offboarding.api.dto.OffboardingDeactivationDtos.StartAttemptResponse;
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
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import com.asseterp.common.pagination.PageResponse;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OffboardingDeactivationTaskService {

    private static final String NOTIF_TYPE = "OFFBOARDING_DEACTIVATION_TASK";

    private final OffboardingDeactivationTaskRepository taskRepository;
    private final OffboardingDeactivationAttemptRepository attemptRepository;
    private final AdminNotificationRepository notificationRepository;
    private final EmployeeRepository employeeRepository;
    private final UserAccountRepository userAccountRepository;
    private final OperationalActivityService activityService;
    private AuditPublisher auditPublisher;

    @Autowired(required = false)
    public void setAuditPublisher(AuditPublisher auditPublisher) {
        this.auditPublisher = auditPublisher;
    }
    private final BusinessIdentifierGenerator identifierGenerator;

    public OffboardingDeactivationTaskService(
            OffboardingDeactivationTaskRepository taskRepository,
            OffboardingDeactivationAttemptRepository attemptRepository,
            AdminNotificationRepository notificationRepository,
            EmployeeRepository employeeRepository,
            UserAccountRepository userAccountRepository,
            OperationalActivityService activityService,
            BusinessIdentifierGenerator identifierGenerator) {
        this.taskRepository = taskRepository;
        this.attemptRepository = attemptRepository;
        this.notificationRepository = notificationRepository;
        this.employeeRepository = employeeRepository;
        this.userAccountRepository = userAccountRepository;
        this.activityService = activityService;
        this.identifierGenerator = identifierGenerator;
    }

    /**
     * Idempotently creates exactly ONE account deactivation task and ONE SYSTEM_ADMIN
     * in-app notification for a closed offboarding checklist.
     */
    @Transactional
    public OffboardingDeactivationTask createForClosedChecklist(
            OffboardingChecklist checklist,
            String closedBySubjectId) {
        Optional<OffboardingDeactivationTask> existing =
                taskRepository.findByOffboardingChecklistId(checklist.getId());
        if (existing.isPresent()) {
            return existing.get();
        }

        String subjectId = checklist.getEmployeeSubjectId();
        Employee emp = employeeRepository.findWithDepartmentByKeycloakUserId(subjectId).orElse(null);
        UserAccount userAcc = userAccountRepository.findByKeycloakUserId(subjectId).orElse(null);

        Long deptId = checklist.getDepartment() != null
                ? checklist.getDepartment().getId()
                : (emp != null && emp.getDepartment() != null ? emp.getDepartment().getId() : null);
        String deptCode = checklist.getDepartment() != null
                ? checklist.getDepartment().getCode()
                : (emp != null && emp.getDepartment() != null ? emp.getDepartment().getCode() : null);
        String deptName = checklist.getDepartment() != null
                ? checklist.getDepartment().getName()
                : (emp != null && emp.getDepartment() != null ? emp.getDepartment().getName() : null);

        String employeeName = emp != null && emp.getFullName() != null
                ? emp.getFullName()
                : (userAcc != null && userAcc.getFullName() != null ? userAcc.getFullName() : subjectId);
        String employeeCode = emp != null ? emp.getEmployeeCode() : null;
        String username = userAcc != null ? userAcc.getUsername() : null;
        String email = userAcc != null && userAcc.getEmail() != null
                ? userAcc.getEmail()
                : (emp != null ? emp.getEmail() : null);

        String taskRef = identifierGenerator.nextId(
                IdentifierConfig.PREFIX_DEACTIVATION_TASK, IdentifierConfig.SEQ_DEACTIVATION_TASK);

        OffboardingDeactivationTask saved = taskRepository.saveAndFlush(
                OffboardingDeactivationTask.createPending(
                        taskRef,
                        checklist.getId(),
                        checklist.getChecklistReference(),
                        emp != null ? emp.getId() : null,
                        employeeCode,
                        employeeName,
                        deptId,
                        deptCode,
                        deptName,
                        subjectId,
                        username,
                        email,
                        checklist.getClosedAt(),
                        closedBySubjectId));

        if (!notificationRepository.existsByTaskIdAndNotificationType(saved.getId(), NOTIF_TYPE)) {
            String message = "Action required: Deactivate employee account. "
                    + "Employee: " + employeeName
                    + (employeeCode != null ? " (" + employeeCode + ")" : "")
                    + " | Offboarding ID: " + checklist.getChecklistReference()
                    + " | Task ID: " + saved.getTaskReference()
                    + " | Checklist Status: CLOSED | Task Status: PENDING_DEACTIVATION";
            notificationRepository.saveAndFlush(AdminNotification.forDeactivationTask(
                    saved.getId(),
                    "New Employee Offboarding Task",
                    message,
                    "/admin/offboarding-tasks"));
        }

        activityService.record(
                "OFFBOARDING_DEACTIVATION_TASK_CREATED",
                ActivityScope.ADMIN,
                "OFFBOARDING_DEACTIVATION_TASK",
                saved.getId(),
                saved.getTaskReference(),
                subjectId,
                "Auto-generated account deactivation task " + saved.getTaskReference()
                        + " for closed offboarding " + checklist.getChecklistReference());
        if (auditPublisher != null) {
            auditPublisher.publishChange("OFFBOARDING_DEACTIVATION_TASK", saved.getId(), saved.getTaskReference(),
                    "DEACTIVATION_TASK_CREATED", employeeCode, AuditResult.SUCCESS,
                    "Generated after closing " + checklist.getChecklistReference(),
                    Map.of(),
                    Map.of("status", saved.getStatus().name(), "username", username != null ? username : ""),
                    Map.of("offboardingReference", checklist.getChecklistReference(), "keycloakUserId", subjectId));
        }
        return saved;
    }

    @Transactional(readOnly = true)
    public Optional<OffboardingDeactivationTask> findByChecklistId(Long checklistId) {
        return taskRepository.findByOffboardingChecklistId(checklistId);
    }

    @Transactional(readOnly = true)
    public PageResponse<DeactivationTaskResponse> search(
            DeactivationTaskStatus status,
            Long departmentId,
            String query,
            Instant from,
            Instant to,
            Pageable pageable) {
        String cleanQuery = query != null && !query.isBlank() ? query.trim().toLowerCase() : null;
        Specification<OffboardingDeactivationTask> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (departmentId != null) {
                predicates.add(cb.equal(root.get("departmentId"), departmentId));
            }
            if (cleanQuery != null) {
                String pattern = "%" + cleanQuery + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(cb.coalesce(root.get("employeeName"), "")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("employeeCode"), "")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("username"), "")), pattern),
                        cb.like(cb.lower(root.get("checklistReference")), pattern),
                        cb.like(cb.lower(root.get("taskReference")), pattern)));
            }
            if (from != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("checklistClosedAt"), from));
            }
            if (to != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("checklistClosedAt"), to));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(taskRepository.findAll(spec, pageable).map(this::toResponse));
    }

    @Transactional(readOnly = true)
    public DeactivationTaskResponse getById(Long taskId) {
        return toResponse(requireTask(taskId));
    }

    @Transactional(readOnly = true)
    public List<DeactivationAttemptResponse> getAttempts(Long taskId) {
        requireTask(taskId);
        return attemptRepository.findByTaskIdOrderByAttemptNumberDesc(taskId)
                .stream()
                .map(a -> new DeactivationAttemptResponse(
                        a.getId(), a.getTaskId(), a.getAttemptNumber(),
                        a.getAttemptedBySubjectId(), a.getOutcome(),
                        a.getErrorMessage(), a.getStartedAt(), a.getFinishedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public DeactivationSummaryResponse getSummary() {
        long pending = taskRepository.countByStatus(DeactivationTaskStatus.PENDING_DEACTIVATION);
        long completed = taskRepository.countByStatus(DeactivationTaskStatus.COMPLETED);
        long failed = taskRepository.countByStatus(DeactivationTaskStatus.FAILED);
        long unread = notificationRepository.findByRecipientRoleOrderByCreatedAtDesc("SYSTEM_ADMIN")
                .stream()
                .filter(n -> n.getReadAt() == null)
                .count();
        return new DeactivationSummaryResponse(pending, completed, failed, unread);
    }

    @Transactional(readOnly = true)
    public List<AdminNotificationResponse> listNotifications() {
        return notificationRepository.findByRecipientRoleOrderByCreatedAtDesc("SYSTEM_ADMIN")
                .stream()
                .map(n -> new AdminNotificationResponse(
                        n.getId(), n.getRecipientRole(), n.getNotificationType(),
                        n.getTaskId(), n.getTitle(), n.getMessage(), n.getLinkHref(),
                        n.getReadAt(), n.getReadBySubjectId(), n.getCreatedAt()))
                .toList();
    }

    @Transactional
    public AdminNotificationResponse markNotificationRead(Long notifId, String adminSubjectId) {
        AdminNotification n = notificationRepository.findById(notifId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found: " + notifId));
        n.markRead(adminSubjectId);
        AdminNotification saved = notificationRepository.saveAndFlush(n);
        return new AdminNotificationResponse(
                saved.getId(), saved.getRecipientRole(), saved.getNotificationType(),
                saved.getTaskId(), saved.getTitle(), saved.getMessage(), saved.getLinkHref(),
                saved.getReadAt(), saved.getReadBySubjectId(), saved.getCreatedAt());
    }

    @Transactional
    public StartAttemptResponse startAttempt(Long taskId, String adminSubjectId) {
        OffboardingDeactivationTask task = taskRepository.findByIdForUpdate(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Deactivation task not found: " + taskId));

        if (task.getStatus() == DeactivationTaskStatus.COMPLETED) {
            throw new ResourceConflictException(
                    "TASK_ALREADY_COMPLETED",
                    "Account deactivation task " + task.getTaskReference() + " is already completed.");
        }
        if (task.isInProgress()) {
            throw new ResourceConflictException(
                    "DEACTIVATION_IN_PROGRESS",
                    "A deactivation attempt is already running for " + task.getTaskReference() + ".");
        }

        int attemptNumber = task.startAttempt(adminSubjectId);
        taskRepository.saveAndFlush(task);

        OffboardingDeactivationAttempt attempt = attemptRepository.saveAndFlush(
                OffboardingDeactivationAttempt.start(task.getId(), attemptNumber, adminSubjectId));

        activityService.record(
                "OFFBOARDING_DEACTIVATION_ATTEMPT_STARTED",
                ActivityScope.ADMIN,
                "OFFBOARDING_DEACTIVATION_TASK",
                task.getId(),
                task.getTaskReference(),
                task.getKeycloakUserId(),
                "System Admin started deactivation attempt #" + attemptNumber + " for " + task.getTaskReference());

        return new StartAttemptResponse(
                attempt.getId(),
                attemptNumber,
                task.getId(),
                task.getTaskReference(),
                task.getKeycloakUserId(),
                task.getUsername(),
                task.getEmployeeName(),
                task.getStatus());
    }

    @Transactional
    public DeactivationTaskResponse completeAttempt(
            Long taskId,
            Long attemptId,
            CompleteAttemptRequest request,
            String adminSubjectId) {
        OffboardingDeactivationTask task = taskRepository.findByIdForUpdate(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Deactivation task not found: " + taskId));

        OffboardingDeactivationAttempt attempt = attemptRepository.findById(attemptId)
                .filter(a -> a.getTaskId().equals(taskId))
                .orElseThrow(() -> new ResourceNotFoundException("Deactivation attempt not found: " + attemptId));

        if (Boolean.TRUE.equals(request.succeeded())) {
            boolean alreadyDisabled = Boolean.TRUE.equals(request.alreadyDisabled());
            attempt.finish(
                    alreadyDisabled ? DeactivationAttemptOutcome.ALREADY_DISABLED : DeactivationAttemptOutcome.COMPLETED,
                    alreadyDisabled ? "Keycloak account was already disabled; task reconciled." : null);
            attemptRepository.saveAndFlush(attempt);

            task.markCompleted(adminSubjectId, alreadyDisabled);
            taskRepository.saveAndFlush(task);

            // Sync local user_accounts status to INACTIVE without deleting employee or user account records.
            userAccountRepository.findByKeycloakUserId(task.getKeycloakUserId()).ifPresent(ua -> {
                if (ua.getStatus() != UserAccountStatus.INACTIVE) {
                    ua.updateStatus(UserAccountStatus.INACTIVE);
                    userAccountRepository.saveAndFlush(ua);
                }
            });

            notificationRepository.findByTaskIdAndNotificationType(task.getId(), NOTIF_TYPE)
                    .ifPresent(n -> {
                        n.markRead(adminSubjectId);
                        notificationRepository.saveAndFlush(n);
                    });

            activityService.record(
                    "OFFBOARDING_ACCOUNT_DEACTIVATED",
                    ActivityScope.ADMIN,
                    "OFFBOARDING_DEACTIVATION_TASK",
                    task.getId(),
                    task.getTaskReference(),
                    task.getKeycloakUserId(),
                    (alreadyDisabled ? "Reconciled already-disabled Keycloak account for " : "Deactivated Keycloak account for ")
                            + task.getEmployeeName() + " (" + task.getTaskReference() + ")");
            if (auditPublisher != null) {
                auditPublisher.publishChange("USER_ACCOUNT", task.getKeycloakUserId(), task.getTaskReference(),
                        "USER_ACCOUNT_DEACTIVATED", task.getEmployeeCode(), AuditResult.SUCCESS,
                        alreadyDisabled ? "Already disabled in Keycloak" : "Deactivated via System Admin offboarding task",
                        Map.of("status", "ACTIVE"),
                        Map.of("status", "INACTIVE", "taskStatus", task.getStatus().name()),
                        Map.of("offboardingReference", task.getChecklistReference(), "alreadyDisabled", alreadyDisabled));
            }
        } else {
            String reason = request.errorMessage() != null && !request.errorMessage().isBlank()
                    ? request.errorMessage().trim()
                    : "Keycloak deactivation failed.";
            attempt.finish(DeactivationAttemptOutcome.FAILED, reason);
            attemptRepository.saveAndFlush(attempt);

            task.markFailed(adminSubjectId, reason);
            taskRepository.saveAndFlush(task);

            activityService.record(
                    "OFFBOARDING_DEACTIVATION_FAILED",
                    ActivityScope.ADMIN,
                    "OFFBOARDING_DEACTIVATION_TASK",
                    task.getId(),
                    task.getTaskReference(),
                    task.getKeycloakUserId(),
                    "Account deactivation failed for " + task.getTaskReference() + ": " + reason);
            if (auditPublisher != null) {
                auditPublisher.publishChange("USER_ACCOUNT", task.getKeycloakUserId(), task.getTaskReference(),
                        "USER_ACCOUNT_DEACTIVATION_FAILED", task.getEmployeeCode(), AuditResult.FAILED, reason,
                        Map.of("status", "ACTIVE"),
                        Map.of("status", "ACTIVE", "taskStatus", task.getStatus().name()),
                        Map.of("offboardingReference", task.getChecklistReference()));
            }
        }

        return toResponse(task);
    }

    private OffboardingDeactivationTask requireTask(Long id) {
        return taskRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Deactivation task not found: " + id));
    }

    public DeactivationTaskResponse toResponse(OffboardingDeactivationTask t) {
        return new DeactivationTaskResponse(
                t.getId(), t.getTaskReference(), t.getOffboardingChecklistId(),
                t.getChecklistReference(), t.getEmployeeId(), t.getEmployeeCode(),
                t.getEmployeeName(), t.getDepartmentId(), t.getDepartmentCode(),
                t.getDepartmentName(), t.getKeycloakUserId(), t.getUsername(),
                t.getEmail(), t.getChecklistClosedAt(), t.getChecklistClosedBySubjectId(),
                t.getStatus(), t.isInProgress(), t.isAlreadyDisabled(),
                t.getAttemptCount(), t.getCompletedAt(), t.getCompletedBySubjectId(),
                t.getLastAttemptAt(), t.getLastAttemptBySubjectId(),
                t.getFailureReason(), t.getCreatedAt(), t.getVersion());
    }
}

