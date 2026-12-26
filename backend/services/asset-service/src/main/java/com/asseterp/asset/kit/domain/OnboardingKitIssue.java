package com.asseterp.asset.kit.domain;

import com.asseterp.asset.department.domain.Department;
import jakarta.persistence.CascadeType;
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
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

@Entity
@Table(name = "onboarding_kit_issues")
public class OnboardingKitIssue {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "issue_reference", nullable = false, unique = true, length = 50, updatable = false)
    private String issueReference;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "kit_id", nullable = false)
    private OnboardingKit kit;

    @Column(name = "kit_name_snapshot", nullable = false, length = 160)
    private String kitNameSnapshot;

    @Column(name = "employee_subject_id", nullable = false, length = 100)
    private String employeeSubjectId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "department_id", nullable = false)
    private Department department;

    @Column(name = "idempotency_key", unique = true, length = 100)
    private String idempotencyKey;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private KitIssueStatus status;

    @Column(name = "issued_by_subject_id", nullable = false, length = 100)
    private String issuedBySubjectId;

    @Column(name = "issued_at", nullable = false)
    private Instant issuedAt;

    @Column(name = "notes")
    private String notes;

    @OneToMany(mappedBy = "kitIssue", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<OnboardingKitIssueLine> lines = new ArrayList<>();

    protected OnboardingKitIssue() {
    }

    public static OnboardingKitIssue create(
            String issueReference,
            OnboardingKit kit,
            String employeeSubjectId,
            Department department,
            String idempotencyKey,
            KitIssueStatus status,
            String issuedBySubjectId,
            String notes) {
        OnboardingKitIssue issue = new OnboardingKitIssue();
        issue.issueReference = Objects.requireNonNull(issueReference, "issueReference").trim();
        issue.kit = Objects.requireNonNull(kit, "kit");
        issue.kitNameSnapshot = kit.getName();
        issue.employeeSubjectId = Objects.requireNonNull(employeeSubjectId, "employeeSubjectId").trim();
        issue.department = Objects.requireNonNull(department, "department");
        issue.idempotencyKey = (idempotencyKey == null || idempotencyKey.isBlank()) ? null : idempotencyKey.trim();
        issue.status = Objects.requireNonNull(status, "status");
        issue.issuedBySubjectId = Objects.requireNonNull(issuedBySubjectId, "issuedBySubjectId");
        issue.issuedAt = Instant.now();
        issue.notes = (notes == null || notes.isBlank()) ? null : notes.trim();
        return issue;
    }

    public void addLine(OnboardingKitIssueLine line) {
        this.lines.add(line);
    }

    public Long getId() { return id; }
    public String getIssueReference() { return issueReference; }
    public OnboardingKit getKit() { return kit; }
    public String getKitNameSnapshot() { return kitNameSnapshot; }
    public String getEmployeeSubjectId() { return employeeSubjectId; }
    public Department getDepartment() { return department; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public KitIssueStatus getStatus() { return status; }
    public String getIssuedBySubjectId() { return issuedBySubjectId; }
    public Instant getIssuedAt() { return issuedAt; }
    public String getNotes() { return notes; }
    public List<OnboardingKitIssueLine> getLines() { return lines; }
}

