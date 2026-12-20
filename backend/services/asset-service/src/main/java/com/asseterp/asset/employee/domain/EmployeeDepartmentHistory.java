package com.asseterp.asset.employee.domain;

import com.asseterp.asset.department.domain.Department;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
@Table(name = "employee_department_history")
public class EmployeeDepartmentHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "department_id", nullable = false)
    private Department department;

    @Column(name = "keycloak_user_id", length = 100)
    private String keycloakUserId;

    @Column(name = "assigned_at", nullable = false)
    private Instant assignedAt;

    @Column(name = "ended_at")
    private Instant endedAt;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Column(name = "changed_by", length = 100)
    private String changedBy;

    @Column(name = "change_reason")
    private String changeReason;

    protected EmployeeDepartmentHistory() {
    }

    public static EmployeeDepartmentHistory open(
            Employee employee,
            Department department,
            String changedBy,
            String changeReason) {
        EmployeeDepartmentHistory entry = new EmployeeDepartmentHistory();
        entry.employee = Objects.requireNonNull(employee, "employee");
        entry.department = Objects.requireNonNull(department, "department");
        entry.keycloakUserId = employee.getKeycloakUserId();
        entry.assignedAt = Instant.now();
        entry.active = true;
        entry.changedBy = changedBy;
        entry.changeReason = changeReason != null && !changeReason.isBlank() ? changeReason.trim() : null;
        return entry;
    }

    public void close(String reason) {
        this.active = false;
        this.endedAt = Instant.now();
        if (this.changeReason == null && reason != null && !reason.isBlank()) {
            this.changeReason = reason.trim();
        }
    }

    public Long getId() {
        return id;
    }

    public Employee getEmployee() {
        return employee;
    }

    public Department getDepartment() {
        return department;
    }

    public String getKeycloakUserId() {
        return keycloakUserId;
    }

    public Instant getAssignedAt() {
        return assignedAt;
    }

    public Instant getEndedAt() {
        return endedAt;
    }

    public boolean isActive() {
        return active;
    }

    public String getChangedBy() {
        return changedBy;
    }

    public String getChangeReason() {
        return changeReason;
    }
}

