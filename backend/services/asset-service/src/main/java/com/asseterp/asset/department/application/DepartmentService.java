package com.asseterp.asset.department.application;

import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.department.api.dto.CreateDepartmentRequest;
import com.asseterp.asset.department.api.dto.DepartmentResponse;
import com.asseterp.asset.department.api.dto.UpdateDepartmentRequest;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.department.persistence.DepartmentRepository;
import com.asseterp.asset.employee.persistence.EmployeeDepartmentHistoryRepository;
import com.asseterp.asset.employee.persistence.EmployeeRepository;
import com.asseterp.asset.transfer.persistence.AssetTransferRequestRepository;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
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
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DepartmentService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "code", "name", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.ASC, "name").and(Sort.by("id"));

    private final DepartmentRepository departmentRepository;
    private final EmployeeRepository employeeRepository;
    private final EmployeeDepartmentHistoryRepository departmentHistoryRepository;
    private final AssetAssignmentRepository assignmentRepository;
    private final AssetTransferRequestRepository transferRepository;
    private final AuditPublisher auditPublisher;

    public DepartmentService(
            DepartmentRepository departmentRepository,
            EmployeeRepository employeeRepository,
            EmployeeDepartmentHistoryRepository departmentHistoryRepository,
            AssetAssignmentRepository assignmentRepository,
            AssetTransferRequestRepository transferRepository,
            AuditPublisher auditPublisher) {
        this.departmentRepository = departmentRepository;
        this.employeeRepository = employeeRepository;
        this.departmentHistoryRepository = departmentHistoryRepository;
        this.assignmentRepository = assignmentRepository;
        this.transferRepository = transferRepository;
        this.auditPublisher = auditPublisher;
    }

    @Transactional
    public DepartmentResponse create(CreateDepartmentRequest request) {
        String normalizedCode = Department.normalizeCode(request.code());
        if (departmentRepository.existsByCodeIgnoreCase(normalizedCode)) {
            throw new ResourceConflictException(
                    "DEPARTMENT_CODE_EXISTS",
                    "Department with code '" + normalizedCode + "' already exists.");
        }
        String trimmedName = request.name().trim();
        if (departmentRepository.existsByNameIgnoreCase(trimmedName)) {
            throw new ResourceConflictException(
                    "DEPARTMENT_NAME_EXISTS",
                    "Department with name '" + trimmedName + "' already exists.");
        }
        try {
            Department saved = departmentRepository.saveAndFlush(
                    Department.create(normalizedCode, trimmedName, request.description()));
            auditPublisher.publish("DEPARTMENT", saved.getId(), "CREATE_DEPARTMENT",
                    Map.of("code", saved.getCode(), "name", saved.getName()));
            return DepartmentResponse.from(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "DEPARTMENT_CODE_EXISTS",
                    "Department with code '" + normalizedCode + "' already exists.");
        }
    }

    @Transactional(readOnly = true)
    public PageResponse<DepartmentResponse> search(Boolean active, String query, Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String cleanQuery = query != null && !query.isBlank() ? query.trim().toLowerCase(Locale.ROOT) : null;
        Specification<Department> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (active != null) {
                predicates.add(cb.equal(root.get("active"), active));
            }
            if (cleanQuery != null) {
                String pattern = "%" + cleanQuery + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), pattern),
                        cb.like(cb.lower(root.get("code")), pattern)));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(departmentRepository.findAll(spec, validated).map(DepartmentResponse::from));
    }

    @Transactional(readOnly = true)
    public DepartmentResponse getById(Long id) {
        return DepartmentResponse.from(requireDepartment(id));
    }

    @Transactional
    public DepartmentResponse update(Long id, UpdateDepartmentRequest request) {
        Department department = requireDepartment(id);
        String trimmedName = request.name().trim();
        if (departmentRepository.existsByNameIgnoreCaseAndIdNot(trimmedName, id)) {
            throw new ResourceConflictException(
                    "DEPARTMENT_NAME_EXISTS",
                    "Department with name '" + trimmedName + "' already exists.");
        }
        department.updateMetadata(trimmedName, request.description());
        Department saved = departmentRepository.saveAndFlush(department);
        auditPublisher.publish("DEPARTMENT", saved.getId(), "UPDATE_DEPARTMENT",
                Map.of("code", saved.getCode(), "name", saved.getName()));
        return DepartmentResponse.from(saved);
    }

    @Transactional
    public void deactivate(Long id) {
        Department department = requireDepartment(id);
        department.deactivate();
        departmentRepository.saveAndFlush(department);
        auditPublisher.publish("DEPARTMENT", department.getId(), "DEACTIVATE_DEPARTMENT",
                Map.of("code", department.getCode(), "active", false));
    }

    @Transactional
    public DepartmentResponse activate(Long id) {
        Department department = requireDepartment(id);
        department.activate();
        Department saved = departmentRepository.saveAndFlush(department);
        auditPublisher.publish("DEPARTMENT", saved.getId(), "ACTIVATE_DEPARTMENT",
                Map.of("code", saved.getCode(), "active", true));
        return DepartmentResponse.from(saved);
    }

    @Transactional
    public void deleteDepartment(Long id) {
        Department department = requireDepartment(id);
        boolean hasReferences = employeeRepository.existsByDepartmentId(id)
                || assignmentRepository.existsByDepartmentId(id)
                || transferRepository.existsByFromDepartmentIdOrToDepartmentId(id, id)
                || departmentHistoryRepository.existsByDepartmentId(id);
        if (hasReferences) {
            throw new ResourceConflictException(
                    "DEPARTMENT_IN_USE",
                    "Department '" + department.getCode()
                            + "' cannot be deleted because it has custodians, asset assignments, transfers, or historical records. Deactivate it instead.");
        }
        throw new ResourceConflictException(
                "DEPARTMENT_DELETE_UNSUPPORTED",
                "Departments preserve organizational history and must be deactivated instead of deleted.");
    }

    @Transactional(readOnly = true)
    public Department requireDepartment(Long id) {
        return departmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Department not found: " + id));
    }
}

