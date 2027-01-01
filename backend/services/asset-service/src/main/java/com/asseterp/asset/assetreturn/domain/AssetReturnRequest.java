package com.asseterp.asset.assetreturn.domain;

import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.assignment.domain.AssetAssignment;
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
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "asset_returns")
public class AssetReturnRequest extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "assignment_id", nullable = false)
    private AssetAssignment assignment;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "department_id", nullable = false)
    private Department department;

    @Column(name = "requested_by_subject_id", nullable = false, length = 100)
    private String requestedBySubjectId;

    @Column(name = "requested_at", nullable = false)
    private Instant requestedAt;

    @Column(name = "return_reason", nullable = false)
    private String returnReason;

    @Enumerated(EnumType.STRING)
    @Column(name = "reported_condition", length = 30)
    private AssetCondition reportedCondition;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 25)
    private AssetReturnStatus status = AssetReturnStatus.PENDING_CONFIRMATION;

    @Column(name = "confirmed_by_subject_id", length = 100)
    private String confirmedBySubjectId;

    @Column(name = "confirmed_at")
    private Instant confirmedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "confirmed_condition", length = 30)
    private AssetCondition confirmedCondition;

    @Column(name = "confirmation_notes")
    private String confirmationNotes;

    @Column(name = "return_reference", unique = true, length = 50)
    private String returnReference;

    @Column(name = "employee_id")
    private Long employeeId;

    @Column(name = "employee_subject_id", length = 100)
    private String employeeSubjectId;

    @Enumerated(EnumType.STRING)
    @Column(name = "inspection_condition", length = 30)
    private CheckInCondition inspectionCondition;

    @Column(name = "inspection_comments")
    private String inspectionComments;

    @Column(name = "inspected_by_subject_id", length = 100)
    private String inspectedBySubjectId;

    @Column(name = "inspected_at")
    private Instant inspectedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "acknowledgment_status", nullable = false, length = 30)
    private AcknowledgmentStatus acknowledgmentStatus = AcknowledgmentStatus.PENDING;

    @Column(name = "acknowledgment_comments")
    private String acknowledgmentComments;

    @Column(name = "acknowledged_by_subject_id", length = 100)
    private String acknowledgedBySubjectId;

    @Column(name = "acknowledged_at")
    private Instant acknowledgedAt;

    @Column(name = "unavailable_reason")
    private String unavailableReason;

    @Column(name = "witness_information", length = 255)
    private String witnessInformation;

    @Column(name = "readiness_status", nullable = false, length = 30)
    private String readinessStatus = "PENDING";

    @Column(name = "maintenance_request_id")
    private Long maintenanceRequestId;

    @Column(name = "maintenance_request_reference", length = 60)
    private String maintenanceRequestReference;

    @Enumerated(EnumType.STRING)
    @Column(name = "maintenance_referral_status", nullable = false, length = 30)
    private MaintenanceReferralStatus maintenanceReferralStatus = MaintenanceReferralStatus.NONE;

    @Column(name = "maintenance_referral_error")
    private String maintenanceReferralError;

    @Column(name = "channel", nullable = false, length = 30)
    private String channel = "CUSTODIAN_REQUEST";

    @Enumerated(EnumType.STRING)
    @Column(name = "return_reason_code", length = 40)
    private CheckInReturnReason returnReasonCode;

    @Column(name = "physical_receipt_confirmed", nullable = false)
    private boolean physicalReceiptConfirmed = false;

    @Column(name = "physical_receipt_confirmed_at")
    private Instant physicalReceiptConfirmedAt;

    @Column(name = "physical_receipt_confirmed_by_subject_id", length = 100)
    private String physicalReceiptConfirmedBySubjectId;

    @Column(name = "tag_matches_database", nullable = false)
    private boolean tagMatchesDatabase = false;

    @Column(name = "serial_model_verified", nullable = false)
    private boolean serialModelVerified = false;

    @Column(name = "actual_presenter_name", length = 180)
    private String actualPresenterName;

    @Column(name = "actual_presenter_subject_id", length = 100)
    private String actualPresenterSubjectId;

    @Column(name = "third_party_return", nullable = false)
    private boolean thirdPartyReturn = false;

    @Column(name = "discrepancy_notes")
    private String discrepancyNotes;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "physical_checklist_json", columnDefinition = "jsonb")
    private List<Map<String, Object>> physicalChecklist;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "functional_checks_json", columnDefinition = "jsonb")
    private List<Map<String, Object>> functionalChecks;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected AssetReturnRequest() {
    }

    public static AssetReturnRequest request(
            AssetAssignment assignment,
            String requestedBySubjectId,
            String returnReason,
            AssetCondition reportedCondition) {
        AssetReturnRequest entity = new AssetReturnRequest();
        entity.assignment = Objects.requireNonNull(assignment, "assignment");
        entity.asset = assignment.getAsset();
        entity.department = assignment.getDepartment();
        entity.requestedBySubjectId = Objects.requireNonNull(requestedBySubjectId, "requestedBySubjectId").trim();
        entity.requestedAt = Instant.now();
        entity.returnReason = Objects.requireNonNull(returnReason, "returnReason").trim();
        entity.reportedCondition = reportedCondition;
        entity.status = AssetReturnStatus.PENDING_CONFIRMATION;
        entity.employeeSubjectId = assignment.getCustodianSubjectId();
        entity.acknowledgmentStatus = AcknowledgmentStatus.PENDING;
        entity.readinessStatus = "PENDING";
        entity.maintenanceReferralStatus = MaintenanceReferralStatus.NONE;
        entity.channel = "CUSTODIAN_REQUEST";
        return entity;
    }

    public static AssetReturnRequest startCheckInInspection(
            String returnReference,
            AssetAssignment assignment,
            Long employeeId,
            String officerSubjectId,
            String returnReason,
            CheckInCondition inspectionCondition,
            String inspectionComments) {
        AssetReturnRequest entity = new AssetReturnRequest();
        Instant now = Instant.now();
        entity.returnReference = Objects.requireNonNull(returnReference, "returnReference");
        entity.assignment = Objects.requireNonNull(assignment, "assignment");
        entity.asset = assignment.getAsset();
        entity.department = assignment.getDepartment();
        entity.employeeId = employeeId;
        entity.employeeSubjectId = assignment.getCustodianSubjectId();
        entity.requestedBySubjectId = Objects.requireNonNull(officerSubjectId, "officerSubjectId").trim();
        entity.requestedAt = now;
        entity.returnReason = (returnReason == null || returnReason.isBlank())
                ? "Asset returned for check-in" : returnReason.trim();
        entity.inspectionCondition = Objects.requireNonNull(inspectionCondition, "inspectionCondition");
        entity.reportedCondition = inspectionCondition.toAssetCondition();
        entity.inspectionComments = trimToNull(inspectionComments);
        entity.inspectedBySubjectId = officerSubjectId.trim();
        entity.inspectedAt = now;
        entity.status = AssetReturnStatus.DRAFT_INSPECTION;
        entity.acknowledgmentStatus = AcknowledgmentStatus.PENDING;
        entity.readinessStatus = "PENDING";
        entity.maintenanceReferralStatus = MaintenanceReferralStatus.NONE;
        entity.channel = "OFFICER_CHECK_IN";
        return entity;
    }

    public static AssetReturnRequest startCheckInReceipt(
            String returnReference,
            AssetAssignment assignment,
            Long employeeId,
            String officerSubjectId,
            CheckInReturnReason returnReasonCode,
            String returnReason,
            boolean tagMatchesDatabase,
            boolean serialModelVerified,
            String actualPresenterName,
            String actualPresenterSubjectId,
            boolean thirdPartyReturn,
            String discrepancyNotes) {
        AssetReturnRequest entity = new AssetReturnRequest();
        Instant now = Instant.now();
        entity.returnReference = Objects.requireNonNull(returnReference, "returnReference");
        entity.assignment = Objects.requireNonNull(assignment, "assignment");
        entity.asset = assignment.getAsset();
        entity.department = assignment.getDepartment();
        entity.employeeId = employeeId;
        entity.employeeSubjectId = assignment.getCustodianSubjectId();
        entity.requestedBySubjectId = Objects.requireNonNull(officerSubjectId, "officerSubjectId").trim();
        entity.requestedAt = now;
        entity.returnReasonCode = returnReasonCode;
        entity.returnReason = (returnReason == null || returnReason.isBlank())
                ? (returnReasonCode != null ? returnReasonCode.name().replace('_', ' ') : "Asset returned for check-in")
                : returnReason.trim();
        entity.status = AssetReturnStatus.DRAFT_INSPECTION;
        entity.acknowledgmentStatus = AcknowledgmentStatus.PENDING;
        entity.readinessStatus = "PENDING";
        entity.maintenanceReferralStatus = MaintenanceReferralStatus.NONE;
        entity.channel = "OFFICER_CHECK_IN";
        entity.applyReceipt(
                officerSubjectId, returnReasonCode, returnReason,
                tagMatchesDatabase, serialModelVerified,
                actualPresenterName, actualPresenterSubjectId,
                thirdPartyReturn, discrepancyNotes);
        return entity;
    }

    public void applyReceipt(
            String officerSubjectId,
            CheckInReturnReason returnReasonCode,
            String returnReason,
            boolean tagMatchesDatabase,
            boolean serialModelVerified,
            String actualPresenterName,
            String actualPresenterSubjectId,
            boolean thirdPartyReturn,
            String discrepancyNotes) {
        this.physicalReceiptConfirmed = true;
        this.physicalReceiptConfirmedAt = Instant.now();
        this.physicalReceiptConfirmedBySubjectId = Objects.requireNonNull(officerSubjectId, "officerSubjectId").trim();
        this.returnReasonCode = returnReasonCode;
        if (returnReason != null && !returnReason.isBlank()) {
            this.returnReason = returnReason.trim();
        } else if (returnReasonCode != null) {
            this.returnReason = returnReasonCode.name().replace('_', ' ');
        }
        this.tagMatchesDatabase = tagMatchesDatabase;
        this.serialModelVerified = serialModelVerified;
        this.actualPresenterName = trimToNull(actualPresenterName);
        this.actualPresenterSubjectId = trimToNull(actualPresenterSubjectId);
        this.thirdPartyReturn = thirdPartyReturn;
        this.discrepancyNotes = trimToNull(discrepancyNotes);
    }

    public void updateInspection(
            String officerSubjectId,
            String returnReason,
            CheckInCondition inspectionCondition,
            String inspectionComments) {
        this.inspectionCondition = Objects.requireNonNull(inspectionCondition, "inspectionCondition");
        this.reportedCondition = inspectionCondition.toAssetCondition();
        this.inspectionComments = trimToNull(inspectionComments);
        if (returnReason != null && !returnReason.isBlank()) {
            this.returnReason = returnReason.trim();
        }
        this.inspectedBySubjectId = Objects.requireNonNull(officerSubjectId, "officerSubjectId").trim();
        this.inspectedAt = Instant.now();
    }

    public void applyInspectionDetails(
            CheckInReturnReason returnReasonCode,
            List<Map<String, Object>> physicalChecklist,
            List<Map<String, Object>> functionalChecks) {
        if (returnReasonCode != null) {
            this.returnReasonCode = returnReasonCode;
        }
        this.physicalChecklist = physicalChecklist != null && !physicalChecklist.isEmpty()
                ? List.copyOf(physicalChecklist) : null;
        this.functionalChecks = functionalChecks != null && !functionalChecks.isEmpty()
                ? List.copyOf(functionalChecks) : null;
    }

    public boolean hasFailedFunctionalChecks() {
        if (this.functionalChecks == null || this.functionalChecks.isEmpty()) {
            return false;
        }
        for (Map<String, Object> item : this.functionalChecks) {
            Object result = item.get("result");
            if (result != null && "FAIL".equalsIgnoreCase(String.valueOf(result))) {
                return true;
            }
        }
        return false;
    }

    public boolean requiresWorkshopMaintenance() {
        return (this.inspectionCondition != null && this.inspectionCondition.requiresMaintenance())
                || hasFailedFunctionalChecks();
    }

    public void recordAcknowledgment(
            AcknowledgmentStatus status,
            String actorSubjectId,
            String comments,
            String unavailableReason,
            String witnessInformation) {
        this.acknowledgmentStatus = Objects.requireNonNull(status, "status");
        this.acknowledgedBySubjectId = Objects.requireNonNull(actorSubjectId, "actorSubjectId").trim();
        this.acknowledgedAt = Instant.now();
        this.acknowledgmentComments = trimToNull(comments);
        this.unavailableReason = trimToNull(unavailableReason);
        this.witnessInformation = trimToNull(witnessInformation);
    }

    public void confirmCheckIn(String officerSubjectId, String returnReference, String notes) {
        if (this.returnReference == null && returnReference != null) {
            this.returnReference = returnReference;
        }
        this.status = AssetReturnStatus.CONFIRMED;
        this.confirmedBySubjectId = Objects.requireNonNull(officerSubjectId, "officerSubjectId").trim();
        this.confirmedAt = Instant.now();
        this.confirmedCondition = this.inspectionCondition != null
                ? this.inspectionCondition.toAssetCondition()
                : this.reportedCondition;
        this.confirmationNotes = trimToNull(notes);
        if (requiresWorkshopMaintenance()) {
            this.readinessStatus = "NOT_APPLICABLE";
            this.maintenanceReferralStatus = MaintenanceReferralStatus.PENDING;
        } else {
            this.readinessStatus = "PENDING";
            this.maintenanceReferralStatus = MaintenanceReferralStatus.NONE;
        }
    }

    public void markReadinessStatus(String readinessStatus) {
        this.readinessStatus = Objects.requireNonNull(readinessStatus, "readinessStatus");
    }

    public void markMaintenanceReferred(Long maintenanceRequestId, String maintenanceRequestReference) {
        this.maintenanceRequestId = maintenanceRequestId;
        this.maintenanceRequestReference = trimToNull(maintenanceRequestReference);
        this.maintenanceReferralStatus = MaintenanceReferralStatus.REFERRED;
        this.maintenanceReferralError = null;
    }

    public void markMaintenanceReferralFailed(String error) {
        this.maintenanceReferralStatus = MaintenanceReferralStatus.FAILED;
        this.maintenanceReferralError = trimToNull(error);
    }

    private static String trimToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }

    public void confirm(String actorSubjectId, AssetCondition confirmedCondition, String notes) {
        this.status = AssetReturnStatus.CONFIRMED;
        this.confirmedBySubjectId = Objects.requireNonNull(actorSubjectId, "actorSubjectId").trim();
        this.confirmedAt = Instant.now();
        this.confirmedCondition = confirmedCondition;
        this.confirmationNotes = notes != null && !notes.isBlank() ? notes.trim() : null;
    }

    public void cancel(String actorSubjectId, String notes) {
        this.status = AssetReturnStatus.CANCELLED;
        this.confirmedBySubjectId = Objects.requireNonNull(actorSubjectId, "actorSubjectId").trim();
        this.confirmedAt = Instant.now();
        this.confirmationNotes = notes != null && !notes.isBlank() ? notes.trim() : null;
    }

    public Long getId() {
        return id;
    }

    public AssetAssignment getAssignment() {
        return assignment;
    }

    public Asset getAsset() {
        return asset;
    }

    public Department getDepartment() {
        return department;
    }

    public String getRequestedBySubjectId() {
        return requestedBySubjectId;
    }

    public Instant getRequestedAt() {
        return requestedAt;
    }

    public String getReturnReason() {
        return returnReason;
    }

    public AssetCondition getReportedCondition() {
        return reportedCondition;
    }

    public AssetReturnStatus getStatus() {
        return status;
    }

    public String getConfirmedBySubjectId() {
        return confirmedBySubjectId;
    }

    public Instant getConfirmedAt() {
        return confirmedAt;
    }

    public AssetCondition getConfirmedCondition() {
        return confirmedCondition;
    }

    public String getConfirmationNotes() {
        return confirmationNotes;
    }

    public long getVersion() {
        return version;
    }

    public String getReturnReference() { return returnReference; }
    public Long getEmployeeId() { return employeeId; }
    public String getEmployeeSubjectId() { return employeeSubjectId; }
    public CheckInCondition getInspectionCondition() { return inspectionCondition; }
    public String getInspectionComments() { return inspectionComments; }
    public String getInspectedBySubjectId() { return inspectedBySubjectId; }
    public Instant getInspectedAt() { return inspectedAt; }
    public AcknowledgmentStatus getAcknowledgmentStatus() { return acknowledgmentStatus; }
    public String getAcknowledgmentComments() { return acknowledgmentComments; }
    public String getAcknowledgedBySubjectId() { return acknowledgedBySubjectId; }
    public Instant getAcknowledgedAt() { return acknowledgedAt; }
    public String getUnavailableReason() { return unavailableReason; }
    public String getWitnessInformation() { return witnessInformation; }
    public String getReadinessStatus() { return readinessStatus; }
    public Long getMaintenanceRequestId() { return maintenanceRequestId; }
    public String getMaintenanceRequestReference() { return maintenanceRequestReference; }
    public MaintenanceReferralStatus getMaintenanceReferralStatus() { return maintenanceReferralStatus; }
    public String getMaintenanceReferralError() { return maintenanceReferralError; }
    public String getChannel() { return channel; }
    public CheckInReturnReason getReturnReasonCode() { return returnReasonCode; }
    public boolean isPhysicalReceiptConfirmed() { return physicalReceiptConfirmed; }
    public Instant getPhysicalReceiptConfirmedAt() { return physicalReceiptConfirmedAt; }
    public String getPhysicalReceiptConfirmedBySubjectId() { return physicalReceiptConfirmedBySubjectId; }
    public boolean isTagMatchesDatabase() { return tagMatchesDatabase; }
    public boolean isSerialModelVerified() { return serialModelVerified; }
    public String getActualPresenterName() { return actualPresenterName; }
    public String getActualPresenterSubjectId() { return actualPresenterSubjectId; }
    public boolean isThirdPartyReturn() { return thirdPartyReturn; }
    public String getDiscrepancyNotes() { return discrepancyNotes; }
    public List<Map<String, Object>> getPhysicalChecklist() { return physicalChecklist; }
    public List<Map<String, Object>> getFunctionalChecks() { return functionalChecks; }
}

