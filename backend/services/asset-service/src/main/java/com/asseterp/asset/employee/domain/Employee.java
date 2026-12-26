package com.asseterp.asset.employee.domain;

import com.asseterp.asset.department.domain.Department;
import com.asseterp.common.persistence.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.util.Locale;
import java.util.Objects;

@Entity
@Table(name = "employees")
public class Employee extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "employee_code", nullable = false, unique = true, length = 30, updatable = false)
    private String employeeCode;

    @Column(name = "full_name", nullable = false, length = 150)
    private String fullName;

    @Column(name = "email", length = 150)
    private String email;

    @Column(name = "phone", length = 40)
    private String phone;

    @Column(name = "job_title", length = 100)
    private String jobTitle;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "department_id")
    private Department department;

    @Column(name = "keycloak_user_id", unique = true, length = 100)
    private String keycloakUserId;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected Employee() {
    }

    public static Employee create(
            String employeeCode,
            String fullName,
            String email,
            String phone,
            String jobTitle,
            Department department,
            String keycloakUserId) {
        Employee employee = new Employee();
        employee.employeeCode = normalizeCode(employeeCode);
        employee.fullName = Objects.requireNonNull(fullName, "fullName").trim();
        employee.email = trimToNull(email);
        employee.phone = trimToNull(phone);
        employee.jobTitle = trimToNull(jobTitle);
        employee.department = department;
        employee.keycloakUserId = trimToNull(keycloakUserId);
        employee.active = true;
        return employee;
    }

    public void updateDetails(
            String fullName,
            String email,
            String phone,
            String jobTitle,
            Department department,
            String keycloakUserId) {
        this.fullName = Objects.requireNonNull(fullName, "fullName").trim();
        this.email = trimToNull(email);
        this.phone = trimToNull(phone);
        this.jobTitle = trimToNull(jobTitle);
        this.department = department;
        this.keycloakUserId = trimToNull(keycloakUserId);
    }

    public void updateSelfProfile(String fullName, String email, String phone) {
        if (fullName != null && !fullName.isBlank()) {
            this.fullName = fullName.trim();
        }
        if (email != null) {
            this.email = trimToNull(email);
        }
        if (phone != null) {
            this.phone = trimToNull(phone);
        }
    }

    public void updateEmployeeCode(String employeeCode) {
        this.employeeCode = normalizeCode(employeeCode);
    }

    public void linkKeycloakUser(String keycloakUserId) {
        this.keycloakUserId = trimToNull(keycloakUserId);
    }

    public void deactivate() {
        this.active = false;
    }

    public void activate() {
        this.active = true;
    }

    public static String normalizeCode(String code) {
        return Objects.requireNonNull(code, "employeeCode").trim().toUpperCase(Locale.ROOT);
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public Long getId() {
        return id;
    }

    public String getEmployeeCode() {
        return employeeCode;
    }

    public String getFullName() {
        return fullName;
    }

    public String getEmail() {
        return email;
    }

    public String getPhone() {
        return phone;
    }

    public String getJobTitle() {
        return jobTitle;
    }

    public Department getDepartment() {
        return department;
    }

    public String getKeycloakUserId() {
        return keycloakUserId;
    }

    public boolean isActive() {
        return active;
    }

    public long getVersion() {
        return version;
    }
}

