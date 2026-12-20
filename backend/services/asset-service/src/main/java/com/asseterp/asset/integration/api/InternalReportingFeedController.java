package com.asseterp.asset.integration.api;

import com.asseterp.asset.asset.api.dto.AssetResponse;
import com.asseterp.asset.asset.application.AssetService;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.assetreturn.api.dto.AssetReturnResponse;
import com.asseterp.asset.assetreturn.application.AssetReturnService;
import com.asseterp.asset.assetreturn.domain.AssetReturnStatus;
import com.asseterp.asset.assignment.api.dto.AssetAssignmentResponse;
import com.asseterp.asset.assignment.application.AssetAssignmentService;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.disposal.api.dto.DisposalRecordResponse;
import com.asseterp.asset.disposal.persistence.DisposalRecordRepository;
import com.asseterp.asset.software.api.dto.SoftwareLicenseResponse;
import com.asseterp.asset.software.api.dto.SoftwareSummaryResponse;
import com.asseterp.asset.software.application.SoftwareLicenseService;
import com.asseterp.asset.software.domain.SoftwareLicenseStatus;
import com.asseterp.asset.software.domain.SoftwareLicenseType;
import com.asseterp.asset.transfer.api.dto.AssetTransferResponse;
import com.asseterp.asset.transfer.application.AssetTransferService;
import com.asseterp.asset.transfer.domain.TransferStatus;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Read-only internal feed endpoints used by Reporting Service over REST (no direct DB sharing).
 */
@RestController
@RequestMapping("/internal/v1/reporting")
public class InternalReportingFeedController {

    private static final Set<String> DISPOSAL_SORT_FIELDS = Set.of("id", "disposalDate", "createdAt");
    private static final Sort DISPOSAL_DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "disposalDate").and(Sort.by(Sort.Direction.DESC, "id"));

    private final AssetService assetService;
    private final AssetAssignmentService assignmentService;
    private final AssetTransferService transferService;
    private final DisposalRecordRepository disposalRecordRepository;
    private final SoftwareLicenseService softwareLicenseService;
    private final AssetReturnService assetReturnService;

    public InternalReportingFeedController(
            AssetService assetService,
            AssetAssignmentService assignmentService,
            AssetTransferService transferService,
            DisposalRecordRepository disposalRecordRepository,
            SoftwareLicenseService softwareLicenseService,
            AssetReturnService assetReturnService) {
        this.assetService = assetService;
        this.assignmentService = assignmentService;
        this.transferService = transferService;
        this.disposalRecordRepository = disposalRecordRepository;
        this.softwareLicenseService = softwareLicenseService;
        this.assetReturnService = assetReturnService;
    }

    @GetMapping("/assets")
    @PreAuthorize("hasAnyRole('ASSET_OFFICER','STORE_OFFICER','WORKSHOP_TECHNICIAN','AUTHORIZED_MANAGER','AUDITOR','SYSTEM_ADMIN','INTERNAL_SERVICE') or @authz.hasAnyPermission(authentication, 'REPORTS_INVENTORY_VIEW','REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW','MAINTENANCE_WORK','ASSET_READ')")
    public PageResponse<AssetResponse> assets(
            @RequestParam(required = false) AssetStatus status,
            @RequestParam(required = false) AssetCondition condition,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate acquiredFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate acquiredTo,
            Pageable pageable,
            Authentication authentication) {
        return assetService.search(
                null, null, categoryId, status, condition, departmentId,
                null, null, acquiredFrom, acquiredTo, pageable, authentication);
    }

    @GetMapping("/assignments")
    @PreAuthorize("hasAnyRole('ASSET_OFFICER','AUTHORIZED_MANAGER','AUDITOR','SYSTEM_ADMIN','INTERNAL_SERVICE') or @authz.hasAnyPermission(authentication, 'REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW','ASSIGNMENT_READ')")
    public PageResponse<AssetAssignmentResponse> assignments(
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) AssignmentStatus status,
            Pageable pageable) {
        return assignmentService.search(null, departmentId, null, status, pageable);
    }

    @GetMapping("/transfers")
    @PreAuthorize("hasAnyRole('ASSET_OFFICER','AUTHORIZED_MANAGER','AUDITOR','SYSTEM_ADMIN','INTERNAL_SERVICE') or @authz.hasAnyPermission(authentication, 'REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW','TRANSFER_READ')")
    public PageResponse<AssetTransferResponse> transfers(
            @RequestParam(required = false) TransferStatus status,
            Pageable pageable,
            Authentication authentication) {
        return transferService.search(null, status, pageable, authentication);
    }

    @GetMapping("/disposals")
    @PreAuthorize("hasAnyRole('ASSET_OFFICER','AUTHORIZED_MANAGER','AUDITOR','SYSTEM_ADMIN','INTERNAL_SERVICE') or @authz.hasAnyPermission(authentication, 'REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW','DISPOSAL_READ')")
    public PageResponse<DisposalRecordResponse> disposals(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, DISPOSAL_SORT_FIELDS, DISPOSAL_DEFAULT_SORT);
        org.springframework.data.jpa.domain.Specification<com.asseterp.asset.disposal.domain.DisposalRecord> spec =
                (root, query, cb) -> {
                    var predicates = new java.util.ArrayList<jakarta.persistence.criteria.Predicate>();
                    if (fromDate != null) {
                        predicates.add(cb.greaterThanOrEqualTo(root.get("disposalDate"), fromDate));
                    }
                    if (toDate != null) {
                        predicates.add(cb.lessThanOrEqualTo(root.get("disposalDate"), toDate));
                    }
                    return cb.and(predicates.toArray(jakarta.persistence.criteria.Predicate[]::new));
                };
        return PageResponse.from(disposalRecordRepository
                .findAll(spec, validated)
                .map(DisposalRecordResponse::from));
    }

    @GetMapping("/software-licenses")
    @PreAuthorize("hasAnyRole('ASSET_OFFICER','AUTHORIZED_MANAGER','AUDITOR','SYSTEM_ADMIN','INTERNAL_SERVICE') or @authz.hasAnyPermission(authentication, 'REPORTS_INVENTORY_VIEW','REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW','SOFTWARE_READ')")
    public PageResponse<SoftwareLicenseResponse> softwareLicenses(
            @RequestParam(required = false) SoftwareLicenseStatus status,
            @RequestParam(required = false) SoftwareLicenseType licenseType,
            Pageable pageable) {
        return softwareLicenseService.search(null, licenseType, status, null, pageable);
    }

    @GetMapping("/software-expirations")
    @PreAuthorize("hasAnyRole('ASSET_OFFICER','AUTHORIZED_MANAGER','AUDITOR','SYSTEM_ADMIN','INTERNAL_SERVICE') or @authz.hasAnyPermission(authentication, 'REPORTS_INVENTORY_VIEW','REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW','SOFTWARE_READ')")
    public List<SoftwareLicenseResponse> softwareExpirations(
            @RequestParam(defaultValue = "60") int days) {
        return softwareLicenseService.findExpiring(days);
    }

    @GetMapping("/software-summary")
    @PreAuthorize("hasAnyRole('ASSET_OFFICER','AUTHORIZED_MANAGER','AUDITOR','SYSTEM_ADMIN','INTERNAL_SERVICE') or @authz.hasAnyPermission(authentication, 'REPORTS_INVENTORY_VIEW','REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW','SOFTWARE_READ')")
    public SoftwareSummaryResponse softwareSummary() {
        return softwareLicenseService.getSummary();
    }

    @GetMapping("/asset-returns")
    @PreAuthorize("hasAnyRole('ASSET_OFFICER','AUTHORIZED_MANAGER','AUDITOR','SYSTEM_ADMIN','INTERNAL_SERVICE') or @authz.hasAnyPermission(authentication, 'REPORTS_MANAGEMENT_SUMMARY_VIEW','AUDIT_LOGS_VIEW','ASSIGNMENT_READ')")
    public PageResponse<AssetReturnResponse> assetReturns(
            @RequestParam(required = false) AssetReturnStatus status,
            Pageable pageable,
            Authentication authentication) {
        return assetReturnService.search(status, null, null, pageable, authentication);
    }
}

