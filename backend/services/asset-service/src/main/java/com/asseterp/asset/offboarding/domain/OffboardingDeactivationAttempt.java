package com.asseterp.asset.offboarding.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "offboarding_deactivation_attempts")
public class OffboardingDeactivationAttempt {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "task_id", nullable = false, updatable = false)
    private Long taskId;

    @Column(name = "attempt_number", nullable = false, updatable = false)
    private int attemptNumber;

    @Column(name = "attempted_by_subject_id", nullable = false, length = 100, updatable = false)
    private String attemptedBySubjectId;

    @Enumerated(EnumType.STRING)
    @Column(name = "outcome", nullable = false, length = 30)
    private DeactivationAttemptOutcome outcome;

    @Column(name = "error_message")
    private String errorMessage;

    @Column(name = "started_at", nullable = false, updatable = false)
    private Instant startedAt;

    @Column(name = "finished_at")
    private Instant finishedAt;

    protected OffboardingDeactivationAttempt() {
    }

    public static OffboardingDeactivationAttempt start(Long taskId, int attemptNumber, String adminSubjectId) {
        OffboardingDeactivationAttempt attempt = new OffboardingDeactivationAttempt();
        attempt.taskId = Objects.requireNonNull(taskId, "taskId");
        attempt.attemptNumber = attemptNumber;
        attempt.attemptedBySubjectId = Objects.requireNonNull(adminSubjectId, "adminSubjectId");
        attempt.outcome = DeactivationAttemptOutcome.STARTED;
        attempt.startedAt = Instant.now();
        return attempt;
    }

    public void finish(DeactivationAttemptOutcome outcome, String errorMessage) {
        this.outcome = Objects.requireNonNull(outcome, "outcome");
        this.errorMessage = errorMessage != null && !errorMessage.isBlank() ? errorMessage.trim() : null;
        this.finishedAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getTaskId() { return taskId; }
    public int getAttemptNumber() { return attemptNumber; }
    public String getAttemptedBySubjectId() { return attemptedBySubjectId; }
    public DeactivationAttemptOutcome getOutcome() { return outcome; }
    public String getErrorMessage() { return errorMessage; }
    public Instant getStartedAt() { return startedAt; }
    public Instant getFinishedAt() { return finishedAt; }
}

