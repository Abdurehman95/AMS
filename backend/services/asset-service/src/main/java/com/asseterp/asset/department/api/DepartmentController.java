package com.asseterp.asset.department.api;

import com.asseterp.asset.department.api.dto.CreateDepartmentRequest;
import com.asseterp.asset.department.api.dto.DepartmentResponse;
import com.asseterp.asset.department.api.dto.DepartmentSummaryResponse;
import com.asseterp.asset.department.api.dto.UpdateDepartmentRequest;
import com.asseterp.asset.department.application.DepartmentService;
import com.asseterp.asset.employee.api.dto.CustodianSummaryResponse;
import com.asseterp.asset.employee.application.CustodianService;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/departments")
public class DepartmentController {

    private final DepartmentService departmentService;
    private final CustodianService custodianService;

    public DepartmentController(DepartmentService departmentService, CustodianService custodianService) {
        this.departmentService = departmentService;
        this.custodianService = custodianService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'DEPARTMENT_CATEGORY_MANAGE')")
    public ApiResponse<DepartmentResponse> create(@Valid @RequestBody CreateDepartmentRequest request) {
        return ApiResponse.ok(
                "Department created",
                departmentService.create(request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<PageResponse<DepartmentResponse>> list(
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String query,
            Pageable pageable) {
        return ApiResponse.ok(
                "Departments retrieved",
                departmentService.search(active, query, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<DepartmentResponse> get(@PathVariable Long id) {
        return ApiResponse.ok(
                "Department retrieved",
                departmentService.getById(id),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, 'DEPARTMENT_CATEGORY_MANAGE')")
    public ApiResponse<DepartmentResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateDepartmentRequest request) {
        return ApiResponse.ok(
                "Department updated",
                departmentService.update(id, request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/{id}/deactivation")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("@authz.hasPermission(authentication, 'DEPARTMENT_CATEGORY_DEACTIVATE')")
    public void deactivate(@PathVariable Long id) {
        departmentService.deactivate(id);
    }

    @PatchMapping("/{id}/activation")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'DEPARTMENT_CATEGORY_MANAGE', 'DEPARTMENT_CATEGORY_DEACTIVATE')")
    public ApiResponse<DepartmentResponse> activate(@PathVariable Long id) {
        return ApiResponse.ok(
                "Department activated",
                departmentService.activate(id),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("@authz.hasPermission(authentication, 'DEPARTMENT_CATEGORY_DEACTIVATE')")
    public void delete(@PathVariable Long id) {
        departmentService.deleteDepartment(id);
    }

    @GetMapping("/{id}/summary")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<DepartmentSummaryResponse> summary(@PathVariable Long id) {
        return ApiResponse.ok(
                "Department summary retrieved",
                custodianService.getDepartmentSummary(id),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}/custodians")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<List<CustodianSummaryResponse>> custodians(
            @PathVariable Long id,
            @RequestParam(defaultValue = "true") boolean activeOnly) {
        return ApiResponse.ok(
                "Department custodians retrieved",
                custodianService.listForDepartment(id, activeOnly),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

