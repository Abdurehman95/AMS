package com.asseterp.asset.transfer.domain;

import com.asseterp.asset.asset.domain.Asset;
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
import java.util.Objects;

@Entity
@Table(name = "asset_transfer_requests")
public class AssetTransferRequest extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "transfer_reference", nullable = false, unique = true, length = 50, updatable = false)
    private String transferReference;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "from_department_id", nullable = false)
    private Department fromDepartment;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "to_department_id", nullable = false)
    private Department toDepartment;

    @Column(name = "from_custodian_subject_id", length = 100)
    private String fromCustodianSubjectId;

    @Column(name = "to_custodian_subject_id", nullable = false, length = 100)
    private String toCustodianSubjectId;

    @Column(name = "requested_by_subject_id", nullable = false, length = 100)
    private String requestedBySubjectId;

    @Column(name = "reason", nullable = false)
    private String reason;

    @Column(name = "requested_at", nullable = false)
    private Instant requestedAt;

    @Column(name = "decided_by_subject_id", length = 100)
    private String decidedBySubjectId;

    @Column(name = "decided_at")
    private Instant decidedAt;

    @Column(name = "decision_notes")
    private String decisionNotes;

    @Column(name = "processed_at")
    private Instant processedAt;

    @Column(name = "received_at")
    private Instant receivedAt;

    @Column(name = "source_assignment_id")
    private Long sourceAssignmentId;

    @Column(name = "pending_assignment_id")
    private Long pendingAssignmentId;

    @Column(name = "processed_by_subject_id", length = 100)
    private String processedBySubjectId;

    @Column(name = "received_by_subject_id", length = 100)
    private String receivedBySubjectId;

    @Column(name = "receipt_remarks")
    private String receiptRemarks;

    @Column(name = "confirmed_location_id")
    private Long confirmedLocationId;

    @Column(name = "confirmed_location_name", length = 160)
    private String confirmedLocationName;

    @Column(name = "previous_location_snapshot", length = 255)
    private String previousLocationSnapshot;

    @Column(name = "additional_notes")
    private String additionalNotes;

    @Column(name = "observed_condition", length = 20)
    private String observedCondition;

    @Column(name = "cancelled_by_subject_id", length = 100)
    private String cancelledBySubjectId;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Column(name = "cancellation_reason")
    private String cancellationReason;

    @Column(name = "problem_reported_by_subject_id", length = 100)
    private String problemReportedBySubjectId;

    @Column(name = "problem_reported_at")
    private Instant problemReportedAt;

    @Column(name = "problem_report_reason")
    private String problemReportReason;

    @Column(name = "compliance_sync_status", length = 30)
    private String complianceSyncStatus;

    @Column(name = "compliance_sync_error")
    private String complianceSyncError;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 25)
    private TransferStatus status;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected AssetTransferRequest() {
    }

    public static AssetTransferRequest submit(
            String transferReference,
            Asset asset,
            Department fromDepartment,
            Department toDepartment,
            String fromCustodianSubjectId,
            String toCustodianSubjectId,
            String requestedBySubjectId,
            String reason) {
        AssetTransferRequest tr = new AssetTransferRequest();
        tr.transferReference = Objects.requireNonNull(transferReference, "transferReference").trim();
        tr.asset = Objects.requireNonNull(asset, "asset");
        tr.fromDepartment = Objects.requireNonNull(fromDepartment, "fromDepartment");
        tr.toDepartment = Objects.requireNonNull(toDepartment, "toDepartment");
        tr.fromCustodianSubjectId = fromCustodianSubjectId;
        tr.toCustodianSubjectId = Objects.requireNonNull(toCustodianSubjectId, "toCustodianSubjectId").trim();
        tr.requestedBySubjectId = Objects.requireNonNull(requestedBySubjectId, "requestedBySubjectId");
        tr.reason = Objects.requireNonNull(reason, "reason").trim();
        tr.requestedAt = Instant.now();
        tr.status = TransferStatus.PENDING_APPROVAL;
        return tr;
    }

    public void approve(String managerSubjectId, String notes) {
        this.status = TransferStatus.APPROVED;
        this.decidedBySubjectId = Objects.requireNonNull(managerSubjectId, "managerSubjectId");
        this.decidedAt = Instant.now();
        this.decisionNotes = notes != null ? notes.trim() : null;
    }

    public void reject(String managerSubjectId, String notes) {
        this.status = TransferStatus.REJECTED;
        this.decidedBySubjectId = Objects.requireNonNull(managerSubjectId, "managerSubjectId");
        this.decidedAt = Instant.now();
        this.decisionNotes = notes != null ? notes.trim() : null;
    }

    public void linkSourceAssignment(Long sourceAssignmentId, String previousLocationSnapshot, String additionalNotes) {
        this.sourceAssignmentId = sourceAssignmentId;
        this.previousLocationSnapshot = previousLocationSnapshot != null && !previousLocationSnapshot.isBlank()
                ? previousLocationSnapshot.trim() : null;
        this.additionalNotes = additionalNotes != null && !additionalNotes.isBlank()
                ? additionalNotes.trim() : null;
    }

    public void markProcessed() {
        this.status = TransferStatus.AWAITING_RECEIPT;
        this.processedAt = Instant.now();
    }

    public void markAwaitingReceipt(String officerSubjectId, Long pendingAssignmentId) {
        this.status = TransferStatus.AWAITING_RECEIPT;
        this.processedBySubjectId = officerSubjectId;
        this.pendingAssignmentId = pendingAssignmentId;
        this.processedAt = Instant.now();
    }

    public void markReceived() {
        this.status = TransferStatus.RECEIVED;
        this.receivedAt = Instant.now();
    }

    public void markReceived(
            String recipientSubjectId,
            String receiptRemarks,
            Long confirmedLocationId,
            String confirmedLocationName,
            String observedCondition) {
        this.status = TransferStatus.RECEIVED;
        this.receivedBySubjectId = recipientSubjectId;
        this.receivedAt = Instant.now();
        this.receiptRemarks = receiptRemarks != null && !receiptRemarks.isBlank() ? receiptRemarks.trim() : null;
        this.confirmedLocationId = confirmedLocationId;
        this.confirmedLocationName = confirmedLocationName;
        this.observedCondition = observedCondition != null && !observedCondition.isBlank()
                ? observedCondition.trim().toUpperCase() : null;
    }

    public void cancel() {
        this.status = TransferStatus.CANCELLED;
        this.cancelledAt = Instant.now();
    }

    public void cancelWithReason(String actorSubjectId, String reason) {
        this.status = TransferStatus.CANCELLED;
        this.cancelledBySubjectId = Objects.requireNonNull(actorSubjectId, "actorSubjectId");
        this.cancelledAt = Instant.now();
        this.cancellationReason = Objects.requireNonNull(reason, "reason").trim();
    }

    public void reportHandoverProblem(String actorSubjectId, String reason) {
        this.problemReportedBySubjectId = Objects.requireNonNull(actorSubjectId, "actorSubjectId");
        this.problemReportedAt = Instant.now();
        this.problemReportReason = Objects.requireNonNull(reason, "reason").trim();
    }

    public void recordComplianceSync(String syncStatus, String error) {
        this.complianceSyncStatus = syncStatus;
        this.complianceSyncError = error;
    }

    public Long getId() {
        return id;
    }

    public String getTransferReference() {
        return transferReference;
    }

    public Asset getAsset() {
        return asset;
    }

    public Department getFromDepartment() {
        return fromDepartment;
    }

    public Department getToDepartment() {
        return toDepartment;
    }

    public String getFromCustodianSubjectId() {
        return fromCustodianSubjectId;
    }

    public String getToCustodianSubjectId() {
        return toCustodianSubjectId;
    }

    public String getRequestedBySubjectId() {
        return requestedBySubjectId;
    }

    public String getReason() {
        return reason;
    }

    public Instant getRequestedAt() {
        return requestedAt;
    }

    public String getDecidedBySubjectId() {
        return decidedBySubjectId;
    }

    public Instant getDecidedAt() {
        return decidedAt;
    }

    public String getDecisionNotes() {
        return decisionNotes;
    }

    public Instant getProcessedAt() {
        return processedAt;
    }

    public Instant getReceivedAt() {
        return receivedAt;
    }

    public Long getSourceAssignmentId() {
        return sourceAssignmentId;
    }

    public Long getPendingAssignmentId() {
        return pendingAssignmentId;
    }

    public String getProcessedBySubjectId() {
        return processedBySubjectId;
    }

    public String getReceivedBySubjectId() {
        return receivedBySubjectId;
    }

    public String getReceiptRemarks() {
        return receiptRemarks;
    }

    public Long getConfirmedLocationId() {
        return confirmedLocationId;
    }

    public String getConfirmedLocationName() {
        return confirmedLocationName;
    }

    public String getPreviousLocationSnapshot() {
        return previousLocationSnapshot;
    }

    public String getAdditionalNotes() {
        return additionalNotes;
    }

    public String getObservedCondition() {
        return observedCondition;
    }

    public String getCancelledBySubjectId() {
        return cancelledBySubjectId;
    }

    public Instant getCancelledAt() {
        return cancelledAt;
    }

    public String getCancellationReason() {
        return cancellationReason;
    }

    public String getProblemReportedBySubjectId() {
        return problemReportedBySubjectId;
    }

    public Instant getProblemReportedAt() {
        return problemReportedAt;
    }

    public String getProblemReportReason() {
        return problemReportReason;
    }

    public String getComplianceSyncStatus() {
        return complianceSyncStatus;
    }

    public String getComplianceSyncError() {
        return complianceSyncError;
    }

    public TransferStatus getStatus() {
        return status;
    }

    public long getVersion() {
        return version;
    }
}

