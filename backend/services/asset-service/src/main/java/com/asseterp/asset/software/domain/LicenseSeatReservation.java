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
@Table(name = "license_seat_reservations")
public class LicenseSeatReservation extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "reservation_code", nullable = false, unique = true, length = 50, updatable = false)
    private String reservationCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "software_request_id")
    private SoftwareRequest softwareRequest;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "software_product_id", nullable = false)
    private SoftwareProduct softwareProduct;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "software_license_id", nullable = false)
    private SoftwareLicense softwareLicense;

    @Enumerated(EnumType.STRING)
    @Column(name = "allocation_target_type", nullable = false, length = 20)
    private AllocationTargetType allocationTargetType;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "employee_id")
    private Employee employee;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "asset_id")
    private Asset asset;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "department_id")
    private Department department;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private LicenseReservationStatus status = LicenseReservationStatus.RESERVED;

    @Column(name = "protected_during_install", nullable = false)
    private boolean protectedDuringInstall = false;

    @Column(name = "reserved_by_subject_id", nullable = false, length = 100)
    private String reservedBySubjectId;

    @Column(name = "reserved_at", nullable = false)
    private Instant reservedAt;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "released_at")
    private Instant releasedAt;

    @Column(name = "expired_at")
    private Instant expiredAt;

    @Column(name = "converted_at")
    private Instant convertedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "license_allocation_id")
    private LicenseAllocation licenseAllocation;

    @Column(name = "release_reason")
    private String releaseReason;

    @Column(name = "notes")
    private String notes;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected LicenseSeatReservation() {
    }

    public static LicenseSeatReservation reserve(
            String reservationCode,
            SoftwareRequest softwareRequest,
            SoftwareProduct softwareProduct,
            SoftwareLicense softwareLicense,
            AllocationTargetType targetType,
            Employee employee,
            Asset asset,
            Department department,
            String reservedBySubjectId,
            Instant reservedAt,
            Instant expiresAt,
            String notes) {
        LicenseSeatReservation res = new LicenseSeatReservation();
        res.reservationCode = Objects.requireNonNull(reservationCode, "reservationCode").trim();
        res.softwareRequest = softwareRequest;
        res.softwareProduct = Objects.requireNonNull(softwareProduct, "softwareProduct");
        res.softwareLicense = Objects.requireNonNull(softwareLicense, "softwareLicense");
        res.allocationTargetType = Objects.requireNonNull(targetType, "targetType");
        res.employee = employee;
        res.asset = asset;
        res.department = department;
        res.status = LicenseReservationStatus.RESERVED;
        res.protectedDuringInstall = false;
        res.reservedBySubjectId = Objects.requireNonNull(reservedBySubjectId, "reservedBySubjectId").trim();
        res.reservedAt = reservedAt != null ? reservedAt : Instant.now();
        res.expiresAt = Objects.requireNonNull(expiresAt, "expiresAt");
        res.notes = trimToNull(notes);
        return res;
    }

    public boolean isUsableNow(Instant now) {
        if (this.status != LicenseReservationStatus.RESERVED) {
            return false;
        }
        return this.protectedDuringInstall || this.expiresAt.isAfter(now);
    }

    public void protectDuringInstall(Instant extendedExpiry) {
        this.protectedDuringInstall = true;
        if (extendedExpiry != null && extendedExpiry.isAfter(this.expiresAt)) {
            this.expiresAt = extendedExpiry;
        }
    }

    public void clearInstallProtection() {
        this.protectedDuringInstall = false;
    }

    public void markAllocated(LicenseAllocation allocation, Instant convertedAt) {
        this.status = LicenseReservationStatus.ALLOCATED;
        this.licenseAllocation = Objects.requireNonNull(allocation, "allocation");
        this.convertedAt = convertedAt != null ? convertedAt : Instant.now();
        this.protectedDuringInstall = false;
    }

    public void release(String reason, Instant releasedAt) {
        this.status = LicenseReservationStatus.RELEASED;
        this.releaseReason = trimToNull(reason);
        this.releasedAt = releasedAt != null ? releasedAt : Instant.now();
        this.protectedDuringInstall = false;
    }

    public void expire(String reason, Instant expiredAt) {
        this.status = LicenseReservationStatus.EXPIRED;
        this.releaseReason = trimToNull(reason);
        this.expiredAt = expiredAt != null ? expiredAt : Instant.now();
        this.protectedDuringInstall = false;
    }

    private static String trimToNull(String value) {
        if (value == null) return null;
        String t = value.trim();
        return t.isEmpty() ? null : t;
    }

    public Long getId() { return id; }
    public String getReservationCode() { return reservationCode; }
    public SoftwareRequest getSoftwareRequest() { return softwareRequest; }
    public SoftwareProduct getSoftwareProduct() { return softwareProduct; }
    public SoftwareLicense getSoftwareLicense() { return softwareLicense; }
    public AllocationTargetType getAllocationTargetType() { return allocationTargetType; }
    public Employee getEmployee() { return employee; }
    public Asset getAsset() { return asset; }
    public Department getDepartment() { return department; }
    public LicenseReservationStatus getStatus() { return status; }
    public boolean isProtectedDuringInstall() { return protectedDuringInstall; }
    public String getReservedBySubjectId() { return reservedBySubjectId; }
    public Instant getReservedAt() { return reservedAt; }
    public Instant getExpiresAt() { return expiresAt; }
    public Instant getReleasedAt() { return releasedAt; }
    public Instant getExpiredAt() { return expiredAt; }
    public Instant getConvertedAt() { return convertedAt; }
    public LicenseAllocation getLicenseAllocation() { return licenseAllocation; }
    public String getReleaseReason() { return releaseReason; }
    public String getNotes() { return notes; }
    public long getVersion() { return version; }
}

