package com.asseterp.asset.employee.application;

import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.config.IdentifierConfig;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.department.application.DepartmentService;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.api.dto.CreateEmployeeRequest;
import com.asseterp.asset.employee.api.dto.EmployeeDepartmentHistoryResponse;
import com.asseterp.asset.employee.api.dto.EmployeeResponse;
import com.asseterp.asset.employee.api.dto.UpdateEmployeeRequest;
import com.asseterp.asset.employee.domain.Employee;
import com.asseterp.asset.employee.domain.EmployeeDepartmentHistory;
import com.asseterp.asset.employee.persistence.EmployeeDepartmentHistoryRepository;
import com.asseterp.asset.employee.persistence.EmployeeRepository;
import com.asseterp.asset.transfer.persistence.AssetTransferRequestRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EmployeeService {

    private static final Set<String> ALLOWED_SORT_FIELDS =
            Set.of("id", "employeeCode", "fullName", "createdAt");
    private static final Sort DEFAULT_SORT =
            Sort.by(Sort.Direction.ASC, "fullName").and(Sort.by("id"));

    private final EmployeeRepository employeeRepository;
    private final EmployeeDepartmentHistoryRepository departmentHistoryRepository;
    private final DepartmentService departmentService;
    private final AssetAssignmentRepository assignmentRepository;
    private final AssetTransferRequestRepository transferRepository;
    private final AuditPublisher auditPublisher;
    private final BusinessIdentifierGenerator identifierGenerator;

    public EmployeeService(
            EmployeeRepository employeeRepository,
            EmployeeDepartmentHistoryRepository departmentHistoryRepository,
            DepartmentService departmentService,
            AssetAssignmentRepository assignmentRepository,
            AssetTransferRequestRepository transferRepository,
            AuditPublisher auditPublisher,
            BusinessIdentifierGenerator identifierGenerator) {
        this.employeeRepository = employeeRepository;
        this.departmentHistoryRepository = departmentHistoryRepository;
        this.departmentService = departmentService;
        this.assignmentRepository = assignmentRepository;
        this.transferRepository = transferRepository;
        this.auditPublisher = auditPublisher;
        this.identifierGenerator = identifierGenerator;
    }

    @Transactional
    public EmployeeResponse create(CreateEmployeeRequest request) {
        String normalizedCode = identifierGenerator.nextId(
                IdentifierConfig.PREFIX_EMPLOYEE, IdentifierConfig.SEQ_EMPLOYEE);

        String cleanKeycloakId = trimToNull(request.keycloakUserId());
        if (cleanKeycloakId != null && employeeRepository.existsByKeycloakUserId(cleanKeycloakId)) {
            throw new ResourceConflictException(
                    "EMPLOYEE_KEYCLOAK_LINK_EXISTS",
                    "Another employee is already linked to Keycloak user '" + cleanKeycloakId + "'.");
        }

        Department department = resolveDepartment(request.departmentId(), true);

        try {
            Employee saved = employeeRepository.saveAndFlush(Employee.create(
                    normalizedCode,
                    request.fullName(),
                    request.email(),
                    request.phone(),
                    request.jobTitle(),
                    department,
                    cleanKeycloakId));
            recordDepartmentChange(saved, null, department, "Initial employee department association");
            auditPublisher.publish("EMPLOYEE", saved.getId(), "CREATE_EMPLOYEE",
                    Map.of("employeeCode", saved.getEmployeeCode(),
                            "fullName", saved.getFullName(),
                            "departmentId", department != null ? department.getId() : 0L));
            return EmployeeResponse.from(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "EMPLOYEE_CONFLICT",
                    "Employee code or linked Keycloak account already exists.");
        }
    }

    @Transactional(readOnly = true)
    public PageResponse<EmployeeResponse> search(
            Long departmentId, Boolean active, String query, Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String cleanQuery = query != null && !query.isBlank() ? query.trim().toLowerCase(Locale.ROOT) : null;

        Specification<Employee> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (departmentId != null) {
                predicates.add(cb.equal(root.get("department").get("id"), departmentId));
            }
            if (active != null) {
                predicates.add(cb.equal(root.get("active"), active));
            }
            if (cleanQuery != null) {
                String pattern = "%" + cleanQuery + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("employeeCode")), pattern),
                        cb.like(cb.lower(root.get("fullName")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("email"), "")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("jobTitle"), "")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("keycloakUserId"), "")), pattern)));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return PageResponse.from(employeeRepository.findAll(spec, validated).map(EmployeeResponse::from));
    }

    @Transactional(readOnly = true)
    public EmployeeResponse getById(Long id) {
        return EmployeeResponse.from(requireEmployee(id));
    }

    @Transactional
    public EmployeeResponse update(Long id, UpdateEmployeeRequest request) {
        Employee employee = requireEmployee(id);

        String cleanKeycloakId = trimToNull(request.keycloakUserId());
        if (cleanKeycloakId != null) {
            employeeRepository.findByKeycloakUserId(cleanKeycloakId)
                    .filter(existing -> !existing.getId().equals(id))
                    .ifPresent(existing -> {
                        throw new ResourceConflictException(
                                "EMPLOYEE_KEYCLOAK_LINK_EXISTS",
                                "Another employee is already linked to Keycloak user '" + cleanKeycloakId + "'.");
                    });
        }

        Long previousDeptId = employee.getDepartment() != null ? employee.getDepartment().getId() : null;
        boolean departmentChanged = request.departmentId() != null
                && !request.departmentId().equals(previousDeptId);
        Department department = resolveDepartment(
                request.departmentId(),
                departmentChanged || previousDeptId == null);
        employee.updateDetails(
                request.fullName(),
                request.email(),
                request.phone(),
                request.jobTitle(),
                department,
                cleanKeycloakId);

        try {
            Employee saved = employeeRepository.saveAndFlush(employee);
            recordDepartmentChange(saved, previousDeptId, department, "Employee department association updated");
            auditPublisher.publish("EMPLOYEE", saved.getId(), "UPDATE_EMPLOYEE",
                    Map.of("employeeCode", saved.getEmployeeCode(),
                            "fullName", saved.getFullName(),
                            "departmentId", department != null ? department.getId() : 0L));
            return EmployeeResponse.from(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "EMPLOYEE_CONFLICT",
                    "Updated employee conflicts with existing record constraints.");
        }
    }

    @Transactional
    public void deactivate(Long id) {
        Employee employee = requireEmployee(id);
        employee.deactivate();
        employeeRepository.saveAndFlush(employee);
        auditPublisher.publish("EMPLOYEE", employee.getId(), "DEACTIVATE_EMPLOYEE",
                Map.of("employeeCode", employee.getEmployeeCode(), "active", false));
    }

    @Transactional
    public EmployeeResponse activate(Long id) {
        Employee employee = requireEmployee(id);
        employee.activate();
        Employee saved = employeeRepository.saveAndFlush(employee);
        auditPublisher.publish("EMPLOYEE", saved.getId(), "ACTIVATE_EMPLOYEE",
                Map.of("employeeCode", saved.getEmployeeCode(), "active", true));
        return EmployeeResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<EmployeeDepartmentHistoryResponse> getDepartmentHistory(Long id) {
        requireEmployee(id);
        return departmentHistoryRepository.findByEmployeeIdOrderByAssignedAtDescIdDesc(id)
                .stream()
                .map(EmployeeDepartmentHistoryResponse::from)
                .toList();
    }

    @Transactional
    public void deleteEmployee(Long id) {
        Employee employee = requireEmployee(id);
        String subject = employee.getKeycloakUserId();
        boolean hasHistory = departmentHistoryRepository.existsByEmployeeId(id)
                || (subject != null && (assignmentRepository.existsByCustodianSubjectId(subject)
                        || transferRepository.existsByFromCustodianSubjectIdOrToCustodianSubjectIdOrRequestedBySubjectId(
                                subject, subject, subject)));
        if (hasHistory) {
            throw new ResourceConflictException(
                    "CUSTODIAN_HAS_HISTORY",
                    "Employee or custodian with assignment, transfer, or department history cannot be deleted. Deactivate instead.");
        }
        throw new ResourceConflictException(
                "EMPLOYEE_DELETE_UNSUPPORTED",
                "Employees preserve organizational history and must be deactivated instead of deleted.");
    }

    private void recordDepartmentChange(
            Employee employee,
            Long previousDepartmentId,
            Department nextDepartment,
            String reason) {
        Long nextDeptId = nextDepartment != null ? nextDepartment.getId() : null;
        if (previousDepartmentId == null && nextDeptId == null) {
            return;
        }
        if (previousDepartmentId != null && previousDepartmentId.equals(nextDeptId)) {
            return;
        }
        departmentHistoryRepository.findByEmployeeIdAndActiveTrue(employee.getId()).ifPresent(open -> {
            open.close(reason);
            departmentHistoryRepository.saveAndFlush(open);
        });
        if (nextDepartment != null) {
            departmentHistoryRepository.saveAndFlush(
                    EmployeeDepartmentHistory.open(employee, nextDepartment, null, reason));
        }
    }

    private Department resolveDepartment(Long departmentId, boolean requireActive) {
        if (departmentId == null) {
            return null;
        }
        Department department = departmentService.requireDepartment(departmentId);
        if (requireActive && !department.isActive()) {
            throw new BusinessRuleException(
                    "DEPARTMENT_INACTIVE",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Cannot associate employee with inactive department '" + department.getCode() + "'.");
        }
        return department;
    }

    private Employee requireEmployee(Long id) {
        return employeeRepository.findWithDepartmentById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found: " + id));
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}

