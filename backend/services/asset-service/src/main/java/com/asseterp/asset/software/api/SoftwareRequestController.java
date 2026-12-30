package com.asseterp.asset.software.api;

import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.AllocateRequestLicensePayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.AssignSoftwareTaskPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.CancelSoftwareRequestPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.ConfirmSoftwareRequestPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.CreateSoftwareRequestPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.PreliminaryLicenseCheckResponse;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.RecordActivationPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.RecordSoftwareTaskResultPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.ReportSoftwareProblemPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.ReserveRequestLicensePayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.ReviewSoftwareRequestPayload;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.SoftwareRequestHistoryResponse;
import com.asseterp.asset.software.api.dto.SoftwareRequestDtos.SoftwareRequestResponse;
import com.asseterp.asset.software.application.SoftwareRequestService;
import com.asseterp.asset.software.domain.InstallationTaskStatus;
import com.asseterp.asset.software.domain.SoftwareRequestStatus;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/software-requests")
public class SoftwareRequestController {

    private final SoftwareRequestService service;

    public SoftwareRequestController(SoftwareRequestService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('DEPARTMENT_CUSTODIAN')")
    public ApiResponse<SoftwareRequestResponse> submit(
            @Valid @RequestBody CreateSoftwareRequestPayload payload,
            Authentication auth) {
        return ApiResponse.ok("Software request submitted",
                service.submit(payload, auth),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('DEPARTMENT_CUSTODIAN','ASSET_OFFICER','SYSTEM_ADMIN','WORKSHOP_TECHNICIAN','AUTHORIZED_MANAGER','AUDITOR')")
    public ApiResponse<PageResponse<SoftwareRequestResponse>> search(
            @RequestParam(required = false) SoftwareRequestStatus status,
            @RequestParam(required = false) InstallationTaskStatus taskStatus,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) String requesterSubjectId,
            @RequestParam(required = false) String assignedTechnicianSubjectId,
            Pageable pageable,
            Authentication auth) {
        return ApiResponse.ok("Software requests retrieved",
                service.search(status, taskStatus, departmentId, requesterSubjectId,
                        assignedTechnicianSubjectId, pageable, auth),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('DEPARTMENT_CUSTODIAN','ASSET_OFFICER','SYSTEM_ADMIN','WORKSHOP_TECHNICIAN','AUTHORIZED_MANAGER','AUDITOR')")
    public ApiResponse<SoftwareRequestResponse> get(@PathVariable Long id, Authentication auth) {
        return ApiResponse.ok("Software request retrieved",
                service.getById(id, auth),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}/history")
    @PreAuthorize("hasAnyRole('DEPARTMENT_CUSTODIAN','ASSET_OFFICER','SYSTEM_ADMIN','WORKSHOP_TECHNICIAN','AUTHORIZED_MANAGER','AUDITOR')")
    public ApiResponse<List<SoftwareRequestHistoryResponse>> history(@PathVariable Long id, Authentication auth) {
        return ApiResponse.ok("Software request history retrieved",
                service.getHistory(id, auth),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}/preliminary-license-check")
    @PreAuthorize("hasAnyRole('ASSET_OFFICER','SYSTEM_ADMIN','AUDITOR')")
    public ApiResponse<PreliminaryLicenseCheckResponse> preliminaryCheck(@PathVariable Long id) {
        return ApiResponse.ok("Preliminary license availability checked",
                service.checkPreliminaryAvailability(id),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/review")
    @PreAuthorize("hasRole('ASSET_OFFICER')")
    public ApiResponse<SoftwareRequestResponse> review(
            @PathVariable Long id,
            @Valid @RequestBody ReviewSoftwareRequestPayload payload,
            Authentication auth) {
        return ApiResponse.ok("Software request reviewed",
                service.review(id, payload, SecuritySubjectUtils.requireSubject(auth)),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/reserve-license")
    @PreAuthorize("hasRole('ASSET_OFFICER')")
    public ApiResponse<SoftwareRequestResponse> reserveLicense(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) ReserveRequestLicensePayload payload,
            Authentication auth) {
        return ApiResponse.ok("License seat reserved for software request",
                service.reserveLicenseForRequest(id, payload, SecuritySubjectUtils.requireSubject(auth)),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/assign-technician")
    @PreAuthorize("hasRole('SYSTEM_ADMIN')")
    public ApiResponse<SoftwareRequestResponse> assignTechnician(
            @PathVariable Long id,
            @Valid @RequestBody AssignSoftwareTaskPayload payload,
            Authentication auth) {
        return ApiResponse.ok("Technician assigned to software installation task",
                service.assignTechnician(id, payload, SecuritySubjectUtils.requireSubject(auth)),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/installation/start")
    @PreAuthorize("hasAnyRole('WORKSHOP_TECHNICIAN','SYSTEM_ADMIN')")
    public ApiResponse<SoftwareRequestResponse> startInstallation(
            @PathVariable Long id,
            Authentication auth) {
        return ApiResponse.ok("Software installation started",
                service.startInstallation(id, auth),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/installation/result")
    @PreAuthorize("hasAnyRole('WORKSHOP_TECHNICIAN','SYSTEM_ADMIN')")
    public ApiResponse<SoftwareRequestResponse> recordInstallationResult(
            @PathVariable Long id,
            @Valid @RequestBody RecordSoftwareTaskResultPayload payload,
            Authentication auth) {
        return ApiResponse.ok("Installation result recorded",
                service.recordInstallationResult(id, payload, auth),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/allocate-license")
    @PreAuthorize("hasRole('ASSET_OFFICER')")
    public ApiResponse<SoftwareRequestResponse> allocateLicense(
            @PathVariable Long id,
            @Valid @RequestBody AllocateRequestLicensePayload payload,
            Authentication auth) {
        return ApiResponse.ok("License allocated to software request",
                service.allocateLicense(id, payload, SecuritySubjectUtils.requireSubject(auth)),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/activation")
    @PreAuthorize("hasAnyRole('WORKSHOP_TECHNICIAN','SYSTEM_ADMIN')")
    public ApiResponse<SoftwareRequestResponse> recordActivation(
            @PathVariable Long id,
            @Valid @RequestBody RecordActivationPayload payload,
            Authentication auth) {
        return ApiResponse.ok("Activation status recorded",
                service.recordActivation(id, payload, auth),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/compliance/recheck")
    @PreAuthorize("hasAnyRole('ASSET_OFFICER','SYSTEM_ADMIN')")
    public ApiResponse<SoftwareRequestResponse> recheckCompliance(
            @PathVariable Long id,
            Authentication auth) {
        return ApiResponse.ok("Compliance refreshed",
                service.refreshCompliance(id, SecuritySubjectUtils.requireSubject(auth)),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/confirm")
    @PreAuthorize("hasRole('DEPARTMENT_CUSTODIAN')")
    public ApiResponse<SoftwareRequestResponse> confirmWorking(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) ConfirmSoftwareRequestPayload payload,
            Authentication auth) {
        return ApiResponse.ok("Software request completed",
                service.confirmWorking(id, payload, auth),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/report-problem")
    @PreAuthorize("hasRole('DEPARTMENT_CUSTODIAN')")
    public ApiResponse<SoftwareRequestResponse> reportProblem(
            @PathVariable Long id,
            @Valid @RequestBody ReportSoftwareProblemPayload payload,
            Authentication auth) {
        return ApiResponse.ok("Problem reported on software request",
                service.reportProblem(id, payload, auth),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasAnyRole('DEPARTMENT_CUSTODIAN','ASSET_OFFICER','SYSTEM_ADMIN')")
    public ApiResponse<SoftwareRequestResponse> cancel(
            @PathVariable Long id,
            @Valid @RequestBody CancelSoftwareRequestPayload payload,
            Authentication auth) {
        return ApiResponse.ok("Software request cancelled",
                service.cancel(id, payload, auth),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

