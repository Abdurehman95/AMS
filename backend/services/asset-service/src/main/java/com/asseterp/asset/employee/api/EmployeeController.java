package com.asseterp.asset.employee.api;

import com.asseterp.asset.employee.api.dto.CreateEmployeeRequest;
import com.asseterp.asset.employee.api.dto.EmployeeDepartmentHistoryResponse;
import com.asseterp.asset.employee.api.dto.EmployeeResponse;
import com.asseterp.asset.employee.api.dto.UpdateEmployeeRequest;
import com.asseterp.asset.employee.application.EmployeeService;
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
@RequestMapping("/api/v1/employees")
public class EmployeeController {

    private final EmployeeService employeeService;

    public EmployeeController(EmployeeService employeeService) {
        this.employeeService = employeeService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'EMPLOYEE_MANAGE')")
    public ApiResponse<EmployeeResponse> create(@Valid @RequestBody CreateEmployeeRequest request) {
        return ApiResponse.ok(
                "Employee created",
                employeeService.create(request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<PageResponse<EmployeeResponse>> list(
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String query,
            Pageable pageable) {
        return ApiResponse.ok(
                "Employees retrieved",
                employeeService.search(departmentId, active, query, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<EmployeeResponse> get(@PathVariable Long id) {
        return ApiResponse.ok(
                "Employee retrieved",
                employeeService.getById(id),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, 'EMPLOYEE_MANAGE')")
    public ApiResponse<EmployeeResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateEmployeeRequest request) {
        return ApiResponse.ok(
                "Employee updated",
                employeeService.update(id, request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/{id}/deactivation")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("@authz.hasPermission(authentication, 'EMPLOYEE_DEACTIVATE')")
    public void deactivate(@PathVariable Long id) {
        employeeService.deactivate(id);
    }

    @PatchMapping("/{id}/activation")
    @PreAuthorize("@authz.hasPermission(authentication, 'EMPLOYEE_DEACTIVATE')")
    public ApiResponse<EmployeeResponse> activate(@PathVariable Long id) {
        return ApiResponse.ok(
                "Employee activated",
                employeeService.activate(id),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}/department-history")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<List<EmployeeDepartmentHistoryResponse>> departmentHistory(@PathVariable Long id) {
        return ApiResponse.ok(
                "Employee department history retrieved",
                employeeService.getDepartmentHistory(id),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("@authz.hasPermission(authentication, 'EMPLOYEE_DEACTIVATE')")
    public void delete(@PathVariable Long id) {
        employeeService.deleteEmployee(id);
    }
}

