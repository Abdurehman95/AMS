package com.asseterp.asset.receiving.domain;

import com.asseterp.asset.asset.domain.AssetCondition;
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
import java.util.Objects;

@Entity
@Table(name = "received_items")
public class ReceivedItem extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "receiving_record_id", nullable = false)
    private ReceivingRecord receivingRecord;

    @Column(name = "item_name", nullable = false, length = 180)
    private String itemName;

    @Column(name = "description")
    private String description;

    @Column(name = "quantity", nullable = false)
    private Integer quantity;

    @Column(name = "unit_cost", precision = 19, scale = 2)
    private BigDecimal unitCost;

    @Enumerated(EnumType.STRING)
    @Column(name = "item_type", nullable = false, length = 20)
    private ReceivedItemType itemType = ReceivedItemType.HARDWARE;

    @Column(name = "manufacturer", length = 120)
    private String manufacturer;

    @Column(name = "model", length = 120)
    private String model;

    @Column(name = "serial_number", length = 120)
    private String serialNumber;

    @Enumerated(EnumType.STRING)
    @Column(name = "item_condition", length = 30)
    private AssetCondition itemCondition;

    @Column(name = "software_publisher", length = 150)
    private String softwarePublisher;

    @Column(name = "license_type", length = 40)
    private String licenseType;

    @Column(name = "licensing_model", length = 40)
    private String licensingModel;

    @Column(name = "license_agreement_ref", length = 150)
    private String licenseAgreementRef;

    @Enumerated(EnumType.STRING)
    @Column(name = "verification_status", nullable = false, length = 20)
    private VerificationStatus verificationStatus = VerificationStatus.PENDING;

    @Column(name = "verification_notes")
    private String verificationNotes;

    @Column(name = "verified_by", length = 100)
    private String verifiedBy;

    @Column(name = "verified_at")
    private Instant verifiedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "qualification_status", nullable = false, length = 25)
    private QualificationStatus qualificationStatus = QualificationStatus.PENDING;

    @Column(name = "qualification_notes")
    private String qualificationNotes;

    @Column(name = "qualified_by", length = 100)
    private String qualifiedBy;

    @Column(name = "qualified_at")
    private Instant qualifiedAt;

    @Column(name = "qualified_asset_id", unique = true)
    private Long qualifiedAssetId;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected ReceivedItem() {
    }

    public static ReceivedItem create(
            ReceivingRecord receivingRecord,
            String itemName,
            String description,
            Integer quantity,
            BigDecimal unitCost) {
        return create(
                receivingRecord,
                itemName,
                description,
                quantity,
                unitCost,
                ReceivedItemType.HARDWARE,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null);
    }

    public static ReceivedItem create(
            ReceivingRecord receivingRecord,
            String itemName,
            String description,
            Integer quantity,
            BigDecimal unitCost,
            ReceivedItemType itemType,
            String manufacturer,
            String model,
            String serialNumber,
            AssetCondition itemCondition,
            String softwarePublisher,
            String licenseType,
            String licensingModel,
            String licenseAgreementRef) {
        ReceivedItem item = new ReceivedItem();
        item.receivingRecord = Objects.requireNonNull(receivingRecord, "receivingRecord");
        item.itemName = Objects.requireNonNull(itemName, "itemName").trim();
        item.description = trimToNull(description);
        item.quantity = Objects.requireNonNull(quantity, "quantity");
        item.unitCost = unitCost;
        item.itemType = itemType != null ? itemType : ReceivedItemType.HARDWARE;
        item.manufacturer = trimToNull(manufacturer);
        item.model = trimToNull(model);
        item.serialNumber = trimToNull(serialNumber);
        item.itemCondition = itemCondition;
        item.softwarePublisher = trimToNull(softwarePublisher);
        item.licenseType = trimToNull(licenseType);
        item.licensingModel = trimToNull(licensingModel);
        item.licenseAgreementRef = trimToNull(licenseAgreementRef);
        item.verificationStatus = VerificationStatus.PENDING;
        item.qualificationStatus = QualificationStatus.PENDING;
        return item;
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public void verify(VerificationStatus outcome, String notes, String actorSubjectId) {
        this.verificationStatus = Objects.requireNonNull(outcome, "outcome");
        this.verificationNotes = notes != null ? notes.trim() : null;
        this.verifiedBy = Objects.requireNonNull(actorSubjectId, "actorSubjectId");
        this.verifiedAt = Instant.now();
    }

    public void qualify(QualificationStatus outcome, String notes, String actorSubjectId) {
        this.qualificationStatus = Objects.requireNonNull(outcome, "outcome");
        this.qualificationNotes = notes != null ? notes.trim() : null;
        this.qualifiedBy = Objects.requireNonNull(actorSubjectId, "actorSubjectId");
        this.qualifiedAt = Instant.now();
    }

    public void linkQualifiedAsset(Long assetId) {
        this.qualifiedAssetId = Objects.requireNonNull(assetId, "assetId");
    }

    public Long getId() {
        return id;
    }

    public ReceivingRecord getReceivingRecord() {
        return receivingRecord;
    }

    public String getItemName() {
        return itemName;
    }

    public String getDescription() {
        return description;
    }

    public Integer getQuantity() {
        return quantity;
    }

    public BigDecimal getUnitCost() {
        return unitCost;
    }

    public ReceivedItemType getItemType() {
        return itemType;
    }

    public String getManufacturer() {
        return manufacturer;
    }

    public String getModel() {
        return model;
    }

    public String getSerialNumber() {
        return serialNumber;
    }

    public AssetCondition getItemCondition() {
        return itemCondition;
    }

    public String getSoftwarePublisher() {
        return softwarePublisher;
    }

    public String getLicenseType() {
        return licenseType;
    }

    public String getLicensingModel() {
        return licensingModel;
    }

    public String getLicenseAgreementRef() {
        return licenseAgreementRef;
    }

    public VerificationStatus getVerificationStatus() {
        return verificationStatus;
    }

    public String getVerificationNotes() {
        return verificationNotes;
    }

    public String getVerifiedBy() {
        return verifiedBy;
    }

    public Instant getVerifiedAt() {
        return verifiedAt;
    }

    public QualificationStatus getQualificationStatus() {
        return qualificationStatus;
    }

    public String getQualificationNotes() {
        return qualificationNotes;
    }

    public String getQualifiedBy() {
        return qualifiedBy;
    }

    public Instant getQualifiedAt() {
        return qualifiedAt;
    }

    public Long getQualifiedAssetId() {
        return qualifiedAssetId;
    }

    public long getVersion() {
        return version;
    }
}

