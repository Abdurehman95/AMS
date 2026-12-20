package com.asseterp.asset.software.domain;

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
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Locale;
import java.util.Objects;

@Entity
@Table(name = "software_license_renewals")
public class SoftwareLicenseRenewal extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "renewal_code", nullable = false, unique = true, length = 50)
    private String renewalCode;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "software_license_id", nullable = false)
    private SoftwareLicense softwareLicense;

    @Column(name = "requested_by_subject_id", nullable = false, length = 100)
    private String requestedBySubjectId;

    @Column(name = "requested_at", nullable = false)
    private Instant requestedAt;

    @Column(name = "requested_quantity", nullable = false)
    private Integer requestedQuantity;

    @Column(name = "proposed_expiration_date")
    private LocalDate proposedExpirationDate;

    @Column(name = "estimated_cost", precision = 14, scale = 2)
    private BigDecimal estimatedCost;

    @Column(name = "justification", nullable = false)
    private String justification;

    @Column(name = "previous_quantity", nullable = false)
    private Integer previousQuantity;

    @Column(name = "previous_expiration_date")
    private LocalDate previousExpirationDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 25)
    private RenewalRequestStatus status = RenewalRequestStatus.PENDING_APPROVAL;

    @Column(name = "decided_by_subject_id", length = 100)
    private String decidedBySubjectId;

    @Column(name = "decided_at")
    private Instant decidedAt;

    @Column(name = "decision_notes")
    private String decisionNotes;

    @Column(name = "completed_by_subject_id", length = 100)
    private String completedBySubjectId;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "renewal_contract_reference", length = 150)
    private String renewalContractReference;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected SoftwareLicenseRenewal() {
    }

    public static SoftwareLicenseRenewal submit(
            String renewalCode,
            SoftwareLicense softwareLicense,
            String requestedBySubjectId,
            Integer requestedQuantity,
            LocalDate proposedExpirationDate,
            BigDecimal estimatedCost,
            String justification) {
        SoftwareLicenseRenewal renewal = new SoftwareLicenseRenewal();
        renewal.renewalCode = Objects.requireNonNull(renewalCode, "renewalCode").trim().toUpperCase(Locale.ROOT);
        renewal.softwareLicense = Objects.requireNonNull(softwareLicense, "softwareLicense");
        renewal.requestedBySubjectId = Objects.requireNonNull(requestedBySubjectId, "requestedBySubjectId").trim();
        renewal.requestedAt = Instant.now();
        renewal.requestedQuantity = Objects.requireNonNull(requestedQuantity, "requestedQuantity");
        renewal.proposedExpirationDate = proposedExpirationDate;
        renewal.estimatedCost = estimatedCost;
        renewal.justification = Objects.requireNonNull(justification, "justification").trim();
        renewal.previousQuantity = softwareLicense.getPurchasedQuantity();
        renewal.previousExpirationDate = softwareLicense.getExpirationDate();
        renewal.status = RenewalRequestStatus.PENDING_APPROVAL;
        return renewal;
    }

    public void decide(boolean approved, String actorSubjectId, String decisionNotes) {
        this.status = approved ? RenewalRequestStatus.APPROVED : RenewalRequestStatus.REJECTED;
        this.decidedBySubjectId = Objects.requireNonNull(actorSubjectId, "actorSubjectId").trim();
        this.decidedAt = Instant.now();
        this.decisionNotes = decisionNotes != null && !decisionNotes.isBlank() ? decisionNotes.trim() : null;
    }

    public void markCompleted(String actorSubjectId, String renewalContractReference) {
        this.status = RenewalRequestStatus.COMPLETED;
        this.completedBySubjectId = Objects.requireNonNull(actorSubjectId, "actorSubjectId").trim();
        this.completedAt = Instant.now();
        if (renewalContractReference != null && !renewalContractReference.isBlank()) {
            this.renewalContractReference = renewalContractReference.trim();
        }
    }

    public Long getId() {
        return id;
    }

    public String getRenewalCode() {
        return renewalCode;
    }

    public SoftwareLicense getSoftwareLicense() {
        return softwareLicense;
    }

    public String getRequestedBySubjectId() {
        return requestedBySubjectId;
    }

    public Instant getRequestedAt() {
        return requestedAt;
    }

    public Integer getRequestedQuantity() {
        return requestedQuantity;
    }

    public LocalDate getProposedExpirationDate() {
        return proposedExpirationDate;
    }

    public BigDecimal getEstimatedCost() {
        return estimatedCost;
    }

    public String getJustification() {
        return justification;
    }

    public Integer getPreviousQuantity() {
        return previousQuantity;
    }

    public LocalDate getPreviousExpirationDate() {
        return previousExpirationDate;
    }

    public RenewalRequestStatus getStatus() {
        return status;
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

    public String getCompletedBySubjectId() {
        return completedBySubjectId;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public String getRenewalContractReference() {
        return renewalContractReference;
    }

    public long getVersion() {
        return version;
    }
}

