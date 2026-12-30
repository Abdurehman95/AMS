package com.asseterp.asset.software.domain;

import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.domain.Employee;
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
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "software_requests")
public class SoftwareRequest extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "request_number", nullable = false, unique = true, length = 50, updatable = false)
    private String requestNumber;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "software_product_id", nullable = false)
    private SoftwareProduct softwareProduct;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "employee_id")
    private Employee employee;

    @Column(name = "requester_subject_id", nullable = false, length = 100)
    private String requesterSubjectId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "department_id", nullable = false)
    private Department department;

    @Column(name = "justification", nullable = false)
    private String justification;

    @Column(name = "notes")
    private String notes;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 40)
    private SoftwareRequestStatus status = SoftwareRequestStatus.SUBMITTED;

    @Enumerated(EnumType.STRING)
    @Column(name = "preliminary_license_status", length = 40)
    private PreliminaryLicenseStatus preliminaryLicenseStatus;

    @Column(name = "preliminary_license_note")
    private String preliminaryLicenseNote;

    @Column(name = "reviewed_by_subject_id", length = 100)
    private String reviewedBySubjectId;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Column(name = "rejection_reason")
    private String rejectionReason;

    @Enumerated(EnumType.STRING)
    @Column(name = "installation_task_status", length = 30)
    private InstallationTaskStatus installationTaskStatus;

    @Column(name = "assigned_technician_subject_id", length = 100)
    private String assignedTechnicianSubjectId;

    @Column(name = "assigned_by_subject_id", length = 100)
    private String assignedBySubjectId;

    @Column(name = "assigned_at")
    private Instant assignedAt;

    @Column(name = "installation_started_at")
    private Instant installationStartedAt;

    @Column(name = "installed_at")
    private Instant installedAt;

    @Column(name = "installed_version", length = 80)
    private String installedVersion;

    @Column(name = "installation_notes")
    private String installationNotes;

    @Column(name = "installation_failure_reason")
    private String installationFailureReason;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "software_installation_id")
    private SoftwareInstallation softwareInstallation;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "license_allocation_id")
    private LicenseAllocation licenseAllocation;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "license_reservation_id")
    private LicenseSeatReservation licenseReservation;

    @Column(name = "activation_required", nullable = false)
    private boolean activationRequired = false;

    @Enumerated(EnumType.STRING)
    @Column(name = "activation_status", length = 30)
    private LicenseActivationStatus activationStatus;

    @Column(name = "activation_notes")
    private String activationNotes;

    @Column(name = "activated_by_subject_id", length = 100)
    private String activatedBySubjectId;

    @Column(name = "activated_at")
    private Instant activatedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "compliance_status", length = 30)
    private InstallationComplianceStatus complianceStatus;

    @Column(name = "confirmed_by_subject_id", length = 100)
    private String confirmedBySubjectId;

    @Column(name = "confirmed_at")
    private Instant confirmedAt;

    @Column(name = "confirmation_comments")
    private String confirmationComments;

    @Column(name = "problem_reported_at")
    private Instant problemReportedAt;

    @Column(name = "problem_report_reason")
    private String problemReportReason;

    @Column(name = "cancelled_by_subject_id", length = 100)
    private String cancelledBySubjectId;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Column(name = "cancellation_reason")
    private String cancellationReason;

    @Column(name = "submitted_at", nullable = false)
    private Instant submittedAt;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected SoftwareRequest() {
    }

    public static SoftwareRequest submit(
            String requestNumber,
            SoftwareProduct softwareProduct,
            Asset asset,
            Employee employee,
            String requesterSubjectId,
            Department department,
            String justification,
            String notes) {
        SoftwareRequest req = new SoftwareRequest();
        req.requestNumber = Objects.requireNonNull(requestNumber, "requestNumber").trim();
        req.softwareProduct = Objects.requireNonNull(softwareProduct, "softwareProduct");
        req.asset = Objects.requireNonNull(asset, "asset");
        req.employee = employee;
        req.requesterSubjectId = Objects.requireNonNull(requesterSubjectId, "requesterSubjectId").trim();
        req.department = Objects.requireNonNull(department, "department");
        req.justification = Objects.requireNonNull(justification, "justification").trim();
        req.notes = trimToNull(notes);
        req.status = SoftwareRequestStatus.SUBMITTED;
        req.submittedAt = Instant.now();
        return req;
    }

    public void approveForInstallation(
            String reviewerSubjectId,
            PreliminaryLicenseStatus prelimStatus,
            String prelimNote) {
        this.reviewedBySubjectId = reviewerSubjectId;
        this.reviewedAt = Instant.now();
        this.preliminaryLicenseStatus = prelimStatus;
        this.preliminaryLicenseNote = trimToNull(prelimNote);
        this.rejectionReason = null;
        this.status = SoftwareRequestStatus.APPROVED_FOR_INSTALLATION;
        this.installationTaskStatus = InstallationTaskStatus.PENDING_INSTALLATION;
    }

    public void markPendingLicenseAvailability(
            String reviewerSubjectId,
            PreliminaryLicenseStatus prelimStatus,
            String note) {
        this.reviewedBySubjectId = reviewerSubjectId;
        this.reviewedAt = Instant.now();
        this.preliminaryLicenseStatus = prelimStatus;
        this.preliminaryLicenseNote = trimToNull(note);
        this.status = SoftwareRequestStatus.PENDING_LICENSE_AVAILABILITY;
    }

    public void reject(String reviewerSubjectId, String reason) {
        this.reviewedBySubjectId = reviewerSubjectId;
        this.reviewedAt = Instant.now();
        this.rejectionReason = Objects.requireNonNull(reason, "reason").trim();
        this.status = SoftwareRequestStatus.REJECTED;
        if (this.installationTaskStatus != null) {
            this.installationTaskStatus = InstallationTaskStatus.CANCELLED;
        }
    }

    public void assignTechnician(String techSubjectId, String assignedBySubjectId) {
        this.assignedTechnicianSubjectId = Objects.requireNonNull(techSubjectId, "techSubjectId").trim();
        this.assignedBySubjectId = Objects.requireNonNull(assignedBySubjectId, "assignedBySubjectId").trim();
        this.assignedAt = Instant.now();
        this.installationTaskStatus = InstallationTaskStatus.ASSIGNED;
        this.installationFailureReason = null;
    }

    public void startInstallation() {
        this.installationTaskStatus = InstallationTaskStatus.IN_PROGRESS;
        this.status = SoftwareRequestStatus.INSTALLATION_IN_PROGRESS;
        this.installationStartedAt = Instant.now();
        this.installationFailureReason = null;
    }

    public void recordInstallationSuccess(
            SoftwareInstallation installation,
            String installedVersion,
            String installationNotes,
            boolean licenseRequired) {
        this.softwareInstallation = installation;
        this.installedVersion = trimToNull(installedVersion);
        this.installationNotes = trimToNull(installationNotes);
        this.installedAt = Instant.now();
        this.installationFailureReason = null;
        this.installationTaskStatus = InstallationTaskStatus.INSTALLED;
        if (licenseRequired) {
            this.status = SoftwareRequestStatus.INSTALLED_PENDING_LICENSE;
        } else {
            this.activationRequired = false;
            this.activationStatus = LicenseActivationStatus.NOT_REQUIRED;
            this.complianceStatus = InstallationComplianceStatus.COMPLIANT;
            this.status = SoftwareRequestStatus.AWAITING_EMPLOYEE_CONFIRMATION;
        }
    }

    public void recordInstallationFailure(String failureReason, String notes) {
        this.installationTaskStatus = InstallationTaskStatus.INSTALLATION_FAILED;
        this.installationFailureReason = Objects.requireNonNull(failureReason, "failureReason").trim();
        this.installationNotes = trimToNull(notes);
        // Keep request open in APPROVED_FOR_INSTALLATION so technician/admin can retry
        this.status = SoftwareRequestStatus.APPROVED_FOR_INSTALLATION;
    }

    public void recordLicenseAllocated(
            LicenseAllocation allocation,
            boolean activationRequired,
            InstallationComplianceStatus complianceStatus) {
        this.licenseAllocation = Objects.requireNonNull(allocation, "allocation");
        this.activationRequired = activationRequired;
        this.complianceStatus = complianceStatus;
        if (activationRequired) {
            this.activationStatus = LicenseActivationStatus.ACTIVATION_PENDING;
            this.status = SoftwareRequestStatus.ACTIVATION_PENDING;
        } else {
            this.activationStatus = LicenseActivationStatus.NOT_REQUIRED;
            this.status = complianceStatus == InstallationComplianceStatus.COMPLIANT
                    ? SoftwareRequestStatus.AWAITING_EMPLOYEE_CONFIRMATION
                    : SoftwareRequestStatus.PENDING_COMPLIANCE_CHECK;
        }
    }

    public void recordActivation(
            String actorSubjectId,
            LicenseActivationStatus activationResult,
            String notes,
            InstallationComplianceStatus complianceStatus) {
        this.activatedBySubjectId = actorSubjectId;
        this.activatedAt = Instant.now();
        this.activationStatus = Objects.requireNonNull(activationResult, "activationResult");
        this.activationNotes = trimToNull(notes);
        this.complianceStatus = complianceStatus;
        if (activationResult == LicenseActivationStatus.ACTIVATED
                || activationResult == LicenseActivationStatus.NOT_REQUIRED) {
            this.status = complianceStatus == InstallationComplianceStatus.COMPLIANT
                    ? SoftwareRequestStatus.AWAITING_EMPLOYEE_CONFIRMATION
                    : SoftwareRequestStatus.PENDING_COMPLIANCE_CHECK;
        } else {
            this.status = SoftwareRequestStatus.ACTIVATION_PENDING;
        }
    }

    public void applyComplianceRefresh(InstallationComplianceStatus nextCompliance) {
        this.complianceStatus = nextCompliance;
        if (this.status == SoftwareRequestStatus.PENDING_COMPLIANCE_CHECK
                && nextCompliance == InstallationComplianceStatus.COMPLIANT
                && (!this.activationRequired || this.activationStatus == LicenseActivationStatus.ACTIVATED)) {
            this.status = SoftwareRequestStatus.AWAITING_EMPLOYEE_CONFIRMATION;
        }
    }

    public void confirmWorking(String employeeSubjectId, String comments) {
        this.confirmedBySubjectId = employeeSubjectId;
        this.confirmedAt = Instant.now();
        this.confirmationComments = trimToNull(comments);
        this.status = SoftwareRequestStatus.COMPLETED;
    }

    public void reportProblem(String reason) {
        this.problemReportedAt = Instant.now();
        this.problemReportReason = Objects.requireNonNull(reason, "reason").trim();
        this.status = SoftwareRequestStatus.PENDING_COMPLIANCE_CHECK;
    }

    public void cancel(String actorSubjectId, String reason) {
        this.cancelledBySubjectId = actorSubjectId;
        this.cancelledAt = Instant.now();
        this.cancellationReason = Objects.requireNonNull(reason, "reason").trim();
        this.status = SoftwareRequestStatus.CANCELLED;
        if (this.installationTaskStatus != null && this.installationTaskStatus != InstallationTaskStatus.INSTALLED) {
            this.installationTaskStatus = InstallationTaskStatus.CANCELLED;
        }
    }

    private static String trimToNull(String value) {
        if (value == null) return null;
        String t = value.trim();
        return t.isEmpty() ? null : t;
    }

    public Long getId() { return id; }
    public String getRequestNumber() { return requestNumber; }
    public SoftwareProduct getSoftwareProduct() { return softwareProduct; }
    public Asset getAsset() { return asset; }
    public Employee getEmployee() { return employee; }
    public String getRequesterSubjectId() { return requesterSubjectId; }
    public Department getDepartment() { return department; }
    public String getJustification() { return justification; }
    public String getNotes() { return notes; }
    public SoftwareRequestStatus getStatus() { return status; }
    public PreliminaryLicenseStatus getPreliminaryLicenseStatus() { return preliminaryLicenseStatus; }
    public String getPreliminaryLicenseNote() { return preliminaryLicenseNote; }
    public String getReviewedBySubjectId() { return reviewedBySubjectId; }
    public Instant getReviewedAt() { return reviewedAt; }
    public String getRejectionReason() { return rejectionReason; }
    public InstallationTaskStatus getInstallationTaskStatus() { return installationTaskStatus; }
    public String getAssignedTechnicianSubjectId() { return assignedTechnicianSubjectId; }
    public String getAssignedBySubjectId() { return assignedBySubjectId; }
    public Instant getAssignedAt() { return assignedAt; }
    public Instant getInstallationStartedAt() { return installationStartedAt; }
    public Instant getInstalledAt() { return installedAt; }
    public String getInstalledVersion() { return installedVersion; }
    public String getInstallationNotes() { return installationNotes; }
    public String getInstallationFailureReason() { return installationFailureReason; }
    public SoftwareInstallation getSoftwareInstallation() { return softwareInstallation; }
    public void attachReservation(LicenseSeatReservation reservation) {
        this.licenseReservation = reservation;
    }

    public LicenseSeatReservation getLicenseReservation() { return licenseReservation; }
    public LicenseAllocation getLicenseAllocation() { return licenseAllocation; }
    public boolean isActivationRequired() { return activationRequired; }
    public LicenseActivationStatus getActivationStatus() { return activationStatus; }
    public String getActivationNotes() { return activationNotes; }
    public String getActivatedBySubjectId() { return activatedBySubjectId; }
    public Instant getActivatedAt() { return activatedAt; }
    public InstallationComplianceStatus getComplianceStatus() { return complianceStatus; }
    public String getConfirmedBySubjectId() { return confirmedBySubjectId; }
    public Instant getConfirmedAt() { return confirmedAt; }
    public String getConfirmationComments() { return confirmationComments; }
    public Instant getProblemReportedAt() { return problemReportedAt; }
    public String getProblemReportReason() { return problemReportReason; }
    public String getCancelledBySubjectId() { return cancelledBySubjectId; }
    public Instant getCancelledAt() { return cancelledAt; }
    public String getCancellationReason() { return cancellationReason; }
    public Instant getSubmittedAt() { return submittedAt; }
    public long getVersion() { return version; }
}

