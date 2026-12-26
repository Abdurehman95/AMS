package com.asseterp.asset.offboarding.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "admin_notifications")
public class AdminNotification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "recipient_role", nullable = false, length = 50, updatable = false)
    private String recipientRole;

    @Column(name = "notification_type", nullable = false, length = 60, updatable = false)
    private String notificationType;

    @Column(name = "task_id", updatable = false)
    private Long taskId;

    @Column(name = "title", nullable = false, length = 200, updatable = false)
    private String title;

    @Column(name = "message", nullable = false, updatable = false)
    private String message;

    @Column(name = "link_href", length = 255, updatable = false)
    private String linkHref;

    @Column(name = "read_at")
    private Instant readAt;

    @Column(name = "read_by_subject_id", length = 100)
    private String readBySubjectId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected AdminNotification() {
    }

    public static AdminNotification forDeactivationTask(
            Long taskId,
            String title,
            String message,
            String linkHref) {
        AdminNotification n = new AdminNotification();
        n.recipientRole = "SYSTEM_ADMIN";
        n.notificationType = "OFFBOARDING_DEACTIVATION_TASK";
        n.taskId = Objects.requireNonNull(taskId, "taskId");
        n.title = Objects.requireNonNull(title, "title");
        n.message = Objects.requireNonNull(message, "message");
        n.linkHref = linkHref;
        n.createdAt = Instant.now();
        return n;
    }

    public void markRead(String subjectId) {
        if (this.readAt == null) {
            this.readAt = Instant.now();
            this.readBySubjectId = subjectId;
        }
    }

    public Long getId() { return id; }
    public String getRecipientRole() { return recipientRole; }
    public String getNotificationType() { return notificationType; }
    public Long getTaskId() { return taskId; }
    public String getTitle() { return title; }
    public String getMessage() { return message; }
    public String getLinkHref() { return linkHref; }
    public Instant getReadAt() { return readAt; }
    public String getReadBySubjectId() { return readBySubjectId; }
    public Instant getCreatedAt() { return createdAt; }
}

