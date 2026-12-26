package com.asseterp.asset.offboarding.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "offboarding_deactivation_tasks")
public class OffboardingDeactivationTask {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "task_reference", nullable = false, unique = true, length = 50, updatable = false)
    private String taskReference;

    @Column(name = "offboarding_checklist_id", nullable = false, unique = true, updatable = false)
    private Long offboardingChecklistId;

    @Column(name = "checklist_reference", nullable = false, length = 60, updatable = false)
    private String checklistReference;

    @Column(name = "employee_id")
    private Long employeeId;

    @Column(name = "employee_code", length = 50)
    private String employeeCode;

    @Column(name = "employee_name", length = 200)
    private String employeeName;

    @Column(name = "department_id")
    private Long departmentId;

    @Column(name = "department_code", length = 50)
    private String departmentCode;

    @Column(name = "department_name", length = 150)
    private String departmentName;

    @Column(name = "keycloak_user_id", nullable = false, length = 100, updatable = false)
    private String keycloakUserId;

    @Column(name = "username", length = 100)
    private String username;

    @Column(name = "email", length = 200)
    private String email;

    @Column(name = "checklist_closed_at", nullable = false, updatable = false)
    private Instant checklistClosedAt;

    @Column(name = "checklist_closed_by_subject_id", nullable = false, length = 100, updatable = false)
    private String checklistClosedBySubjectId;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private DeactivationTaskStatus status;

    @Column(name = "in_progress", nullable = false)
    private boolean inProgress;

    @Column(name = "already_disabled", nullable = false)
    private boolean alreadyDisabled;

    @Column(name = "attempt_count", nullable = false)
    private int attemptCount;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "completed_by_subject_id", length = 100)
    private String completedBySubjectId;

    @Column(name = "last_attempt_at")
    private Instant lastAttemptAt;

    @Column(name = "last_attempt_by_subject_id", length = 100)
    private String lastAttemptBySubjectId;

    @Column(name = "failure_reason")
    private String failureReason;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected OffboardingDeactivationTask() {
    }

    public static OffboardingDeactivationTask createPending(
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
            String checklistClosedBySubjectId) {
        OffboardingDeactivationTask task = new OffboardingDeactivationTask();
        Instant now = Instant.now();
        task.taskReference = Objects.requireNonNull(taskReference, "taskReference");
        task.offboardingChecklistId = Objects.requireNonNull(offboardingChecklistId, "offboardingChecklistId");
        task.checklistReference = Objects.requireNonNull(checklistReference, "checklistReference");
        task.employeeId = employeeId;
        task.employeeCode = employeeCode;
        task.employeeName = employeeName;
        task.departmentId = departmentId;
        task.departmentCode = departmentCode;
        task.departmentName = departmentName;
        task.keycloakUserId = Objects.requireNonNull(keycloakUserId, "keycloakUserId").trim();
        task.username = username;
        task.email = email;
        task.checklistClosedAt = checklistClosedAt != null ? checklistClosedAt : now;
        task.checklistClosedBySubjectId = Objects.requireNonNull(checklistClosedBySubjectId, "checklistClosedBySubjectId");
        task.status = DeactivationTaskStatus.PENDING_DEACTIVATION;
        task.inProgress = false;
        task.alreadyDisabled = false;
        task.attemptCount = 0;
        task.createdAt = now;
        task.updatedAt = now;
        return task;
    }

    public int startAttempt(String adminSubjectId) {
        this.attemptCount += 1;
        this.inProgress = true;
        this.lastAttemptAt = Instant.now();
        this.lastAttemptBySubjectId = Objects.requireNonNull(adminSubjectId, "adminSubjectId");
        this.updatedAt = this.lastAttemptAt;
        return this.attemptCount;
    }

    public void markCompleted(String adminSubjectId, boolean alreadyDisabled) {
        Instant now = Instant.now();
        this.status = DeactivationTaskStatus.COMPLETED;
        this.inProgress = false;
        this.alreadyDisabled = alreadyDisabled;
        this.completedAt = now;
        this.completedBySubjectId = Objects.requireNonNull(adminSubjectId, "adminSubjectId");
        this.failureReason = null;
        this.updatedAt = now;
    }

    public void markFailed(String adminSubjectId, String reason) {
        Instant now = Instant.now();
        this.status = DeactivationTaskStatus.FAILED;
        this.inProgress = false;
        this.lastAttemptAt = now;
        this.lastAttemptBySubjectId = Objects.requireNonNull(adminSubjectId, "adminSubjectId");
        this.failureReason = reason != null && !reason.isBlank() ? reason.trim() : "Deactivation failed.";
        this.updatedAt = now;
    }

    public Long getId() { return id; }
    public String getTaskReference() { return taskReference; }
    public Long getOffboardingChecklistId() { return offboardingChecklistId; }
    public String getChecklistReference() { return checklistReference; }
    public Long getEmployeeId() { return employeeId; }
    public String getEmployeeCode() { return employeeCode; }
    public String getEmployeeName() { return employeeName; }
    public Long getDepartmentId() { return departmentId; }
    public String getDepartmentCode() { return departmentCode; }
    public String getDepartmentName() { return departmentName; }
    public String getKeycloakUserId() { return keycloakUserId; }
    public String getUsername() { return username; }
    public String getEmail() { return email; }
    public Instant getChecklistClosedAt() { return checklistClosedAt; }
    public String getChecklistClosedBySubjectId() { return checklistClosedBySubjectId; }
    public DeactivationTaskStatus getStatus() { return status; }
    public boolean isInProgress() { return inProgress; }
    public boolean isAlreadyDisabled() { return alreadyDisabled; }
    public int getAttemptCount() { return attemptCount; }
    public Instant getCompletedAt() { return completedAt; }
    public String getCompletedBySubjectId() { return completedBySubjectId; }
    public Instant getLastAttemptAt() { return lastAttemptAt; }
    public String getLastAttemptBySubjectId() { return lastAttemptBySubjectId; }
    public String getFailureReason() { return failureReason; }
    public long getVersion() { return version; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}

