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
@Table(name = "license_allocations")
public class LicenseAllocation extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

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

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reservation_id")
    private LicenseSeatReservation reservation;

    @Column(name = "allocated_by", nullable = false, length = 100)
    private String allocatedBy;

    @Column(name = "allocated_at", nullable = false)
    private Instant allocatedAt;

    @Column(name = "deallocated_at")
    private Instant deallocatedAt;

    @Column(name = "deallocated_by", length = 100)
    private String deallocatedBy;

    @Column(name = "deallocation_reason")
    private String deallocationReason;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private LicenseAllocationStatus status = LicenseAllocationStatus.ACTIVE;

    @Column(name = "notes")
    private String notes;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected LicenseAllocation() {
    }

    public static LicenseAllocation allocate(
            SoftwareLicense softwareLicense,
            AllocationTargetType targetType,
            Employee employee,
            Asset asset,
            Department department,
            String allocatedBy,
            String notes) {
        LicenseAllocation allocation = new LicenseAllocation();
        allocation.softwareLicense = Objects.requireNonNull(softwareLicense, "softwareLicense");
        allocation.allocationTargetType = Objects.requireNonNull(targetType, "targetType");
        allocation.employee = employee;
        allocation.asset = asset;
        allocation.department = department;
        allocation.allocatedBy = Objects.requireNonNull(allocatedBy, "allocatedBy").trim();
        allocation.allocatedAt = Instant.now();
        allocation.status = LicenseAllocationStatus.ACTIVE;
        allocation.notes = notes != null && !notes.isBlank() ? notes.trim() : null;
        return allocation;
    }

    public void deallocate(String actorSubjectId, String reason) {
        this.status = LicenseAllocationStatus.DEALLOCATED;
        this.deallocatedBy = Objects.requireNonNull(actorSubjectId, "actorSubjectId").trim();
        this.deallocatedAt = Instant.now();
        this.deallocationReason = reason != null && !reason.isBlank() ? reason.trim() : null;
    }

    public void linkReservation(LicenseSeatReservation reservation) {
        this.reservation = reservation;
    }

    public LicenseSeatReservation getReservation() {
        return reservation;
    }

    public Long getId() {
        return id;
    }

    public SoftwareLicense getSoftwareLicense() {
        return softwareLicense;
    }

    public AllocationTargetType getAllocationTargetType() {
        return allocationTargetType;
    }

    public Employee getEmployee() {
        return employee;
    }

    public Asset getAsset() {
        return asset;
    }

    public Department getDepartment() {
        return department;
    }

    public String getAllocatedBy() {
        return allocatedBy;
    }

    public Instant getAllocatedAt() {
        return allocatedAt;
    }

    public Instant getDeallocatedAt() {
        return deallocatedAt;
    }

    public String getDeallocatedBy() {
        return deallocatedBy;
    }

    public String getDeallocationReason() {
        return deallocationReason;
    }

    public LicenseAllocationStatus getStatus() {
        return status;
    }

    public String getNotes() {
        return notes;
    }

    public long getVersion() {
        return version;
    }
}

