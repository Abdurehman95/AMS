package com.asseterp.asset.offboarding.domain;

import com.asseterp.asset.department.domain.Department;
import com.asseterp.common.persistence.AuditableEntity;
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
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

@Entity
@Table(name = "offboarding_checklists")
public class OffboardingChecklist extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "checklist_reference", nullable = false, unique = true, length = 60)
    private String checklistReference;

    @Column(name = "employee_subject_id", nullable = false, length = 100)
    private String employeeSubjectId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "department_id")
    private Department department;

    @Column(name = "initiated_by_subject_id", nullable = false, length = 100)
    private String initiatedBySubjectId;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private OffboardingChecklistStatus status;

    @Column(name = "initiated_at", nullable = false)
    private Instant initiatedAt;

    @Column(name = "closed_at")
    private Instant closedAt;

    @Column(name = "closed_by_subject_id", length = 100)
    private String closedBySubjectId;

    @Column(name = "notes")
    private String notes;

    @OneToMany(mappedBy = "checklist", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<OffboardingChecklistItem> items = new ArrayList<>();

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    protected OffboardingChecklist() {
    }

    public static OffboardingChecklist initiate(
            String checklistReference,
            String employeeSubjectId,
            Department department,
            String initiatedBySubjectId,
            String notes) {
        OffboardingChecklist c = new OffboardingChecklist();
        c.checklistReference = Objects.requireNonNull(checklistReference, "checklistReference");
        c.employeeSubjectId = Objects.requireNonNull(employeeSubjectId, "employeeSubjectId").trim();
        c.department = department;
        c.initiatedBySubjectId = Objects.requireNonNull(initiatedBySubjectId, "initiatedBySubjectId");
        c.status = OffboardingChecklistStatus.OPEN;
        c.initiatedAt = Instant.now();
        c.notes = (notes == null || notes.isBlank()) ? null : notes.trim();
        return c;
    }

    public void addItem(OffboardingChecklistItem item) {
        this.items.add(item);
    }

    public void markInProgress() {
        if (this.status == OffboardingChecklistStatus.OPEN) {
            this.status = OffboardingChecklistStatus.IN_PROGRESS;
        }
    }

    public void close(String actorSubjectId, String closingNotes) {
        this.status = OffboardingChecklistStatus.CLOSED;
        this.closedAt = Instant.now();
        this.closedBySubjectId = actorSubjectId;
        if (closingNotes != null && !closingNotes.isBlank()) {
            this.notes = closingNotes.trim();
        }
    }

    public Long getId() { return id; }
    public String getChecklistReference() { return checklistReference; }
    public String getEmployeeSubjectId() { return employeeSubjectId; }
    public Department getDepartment() { return department; }
    public String getInitiatedBySubjectId() { return initiatedBySubjectId; }
    public OffboardingChecklistStatus getStatus() { return status; }
    public Instant getInitiatedAt() { return initiatedAt; }
    public Instant getClosedAt() { return closedAt; }
    public String getClosedBySubjectId() { return closedBySubjectId; }
    public String getNotes() { return notes; }
    public List<OffboardingChecklistItem> getItems() { return items; }
}

