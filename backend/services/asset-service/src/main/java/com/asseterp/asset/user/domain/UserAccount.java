package com.asseterp.asset.user.domain;

import com.asseterp.asset.department.domain.Department;
import com.asseterp.common.persistence.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "user_accounts")
public class UserAccount extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "keycloak_user_id", nullable = false, unique = true, length = 100)
    private String keycloakUserId;

    @Column(name = "username", nullable = false, length = 100)
    private String username;

    @Column(name = "email", length = 150)
    private String email;

    @Column(name = "full_name", length = 150)
    private String fullName;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private UserAccountStatus status = UserAccountStatus.ACTIVE;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "department_id")
    private Department department;

    @Column(name = "phone", length = 40)
    private String phone;

    @Column(name = "avatar_storage_key", length = 255)
    private String avatarStorageKey;

    @Column(name = "avatar_content_type", length = 100)
    private String avatarContentType;

    @Column(name = "avatar_updated_at")
    private Instant avatarUpdatedAt;

    protected UserAccount() {
    }

    public static UserAccount create(String keycloakUserId, String username, String email, String fullName) {
        UserAccount account = new UserAccount();
        account.keycloakUserId = Objects.requireNonNull(keycloakUserId, "keycloakUserId").trim();
        account.username = Objects.requireNonNull(username, "username").trim();
        account.email = email != null ? email.trim() : null;
        account.fullName = fullName != null ? fullName.trim() : null;
        account.status = UserAccountStatus.ACTIVE;
        return account;
    }

    public void syncProfile(String username, String email, String fullName) {
        if (username != null && !username.isBlank()) {
            this.username = username.trim();
        }
        this.email = email != null ? email.trim() : this.email;
        this.fullName = fullName != null ? fullName.trim() : this.fullName;
    }

    public void updatePhone(String phone) {
        if (phone == null) {
            this.phone = null;
            return;
        }
        String trimmed = phone.trim();
        this.phone = trimmed.isEmpty() ? null : trimmed;
    }

    public void updateAvatar(String storageKey, String contentType, Instant updatedAt) {
        this.avatarStorageKey = storageKey;
        this.avatarContentType = contentType;
        this.avatarUpdatedAt = updatedAt;
    }

    public void clearAvatar() {
        this.avatarStorageKey = null;
        this.avatarContentType = null;
        this.avatarUpdatedAt = null;
    }

    public void deactivate() {
        this.status = UserAccountStatus.INACTIVE;
    }

    public Long getId() {
        return id;
    }

    public String getKeycloakUserId() {
        return keycloakUserId;
    }

    public String getUsername() {
        return username;
    }

    public String getEmail() {
        return email;
    }

    public String getFullName() {
        return fullName;
    }

    public UserAccountStatus getStatus() {
        return status;
    }

    public Department getDepartment() {
        return department;
    }

    public void assignDepartment(Department department) {
        this.department = department;
    }

    public void updateStatus(UserAccountStatus status) {
        if (status != null) {
            this.status = status;
        }
    }

    public String getPhone() {
        return phone;
    }

    public String getAvatarStorageKey() {
        return avatarStorageKey;
    }

    public String getAvatarContentType() {
        return avatarContentType;
    }

    public Instant getAvatarUpdatedAt() {
        return avatarUpdatedAt;
    }
}

