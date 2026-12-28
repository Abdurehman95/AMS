package com.asseterp.asset.employee.application;

import com.asseterp.asset.asset.application.AssetService;
import com.asseterp.asset.assignment.api.dto.AssetAssignmentResponse;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.department.api.dto.DepartmentResponse;
import com.asseterp.asset.department.api.dto.DepartmentSummaryResponse;
import com.asseterp.asset.department.application.DepartmentService;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.api.dto.AssociateCustodianDepartmentRequest;
import com.asseterp.asset.employee.api.dto.CustodianSummaryResponse;
import com.asseterp.asset.employee.api.dto.EmployeeDepartmentHistoryResponse;
import com.asseterp.asset.employee.domain.Employee;
import com.asseterp.asset.employee.domain.EmployeeDepartmentHistory;
import com.asseterp.asset.employee.persistence.EmployeeDepartmentHistoryRepository;
import com.asseterp.asset.employee.persistence.EmployeeRepository;
import com.asseterp.asset.rbac.domain.ActorCategory;
import com.asseterp.asset.rbac.persistence.UserRoleAssignmentRepository;
import com.asseterp.asset.transfer.persistence.AssetTransferRequestRepository;
import com.asseterp.asset.user.domain.UserAccount;
import com.asseterp.asset.user.domain.UserAccountStatus;
import com.asseterp.asset.user.persistence.UserAccountRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CustodianService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "employeeCode", "fullName", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.ASC, "fullName").and(Sort.by("id"));
    private static final Set<String> ASSIGNMENT_SORT_FIELDS = Set.of("id", "assignedAt", "confirmedAt", "status", "createdAt");
    private static final Sort ASSIGNMENT_DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "assignedAt").and(Sort.by(Sort.Direction.DESC, "id"));

    private final EmployeeRepository employeeRepository;
    private final EmployeeDepartmentHistoryRepository departmentHistoryRepository;
    private final DepartmentService departmentService;
    private final UserRoleAssignmentRepository userRoleAssignmentRepository;
    private final UserAccountRepository userAccountRepository;
    private final AssetAssignmentRepository assignmentRepository;
    private final AssetTransferRequestRepository transferRepository;
    private final AuditPublisher auditPublisher;

    public CustodianService(
            EmployeeRepository employeeRepository,
            EmployeeDepartmentHistoryRepository departmentHistoryRepository,
            DepartmentService departmentService,
            UserRoleAssignmentRepository userRoleAssignmentRepository,
            UserAccountRepository userAccountRepository,
            AssetAssignmentRepository assignmentRepository,
            AssetTransferRequestRepository transferRepository,
            AuditPublisher auditPublisher) {
        this.employeeRepository = employeeRepository;
        this.departmentHistoryRepository = departmentHistoryRepository;
        this.departmentService = departmentService;
        this.userRoleAssignmentRepository = userRoleAssignmentRepository;
        this.userAccountRepository = userAccountRepository;
        this.assignmentRepository = assignmentRepository;
        this.transferRepository = transferRepository;
        this.auditPublisher = auditPublisher;
    }

    @Transactional(readOnly = true)
    public PageResponse<CustodianSummaryResponse> listCustodians(
            Long departmentId,
            Boolean active,
            String query,
            Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        List<String> custodianSubjects = userRoleAssignmentRepository
                .findDistinctUserIdsByActorCategory(ActorCategory.DEPARTMENT_CUSTODIAN);
        if (custodianSubjects.isEmpty()) {
            return PageResponse.from(Page.empty(validated));
        }

        String cleanQuery = query != null && !query.isBlank() ? query.trim().toLowerCase(Locale.ROOT) : null;
        Specification<Employee> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(root.get("keycloakUserId").in(custodianSubjects));
            if (departmentId != null) {
                predicates.add(cb.equal(root.get("department").get("id"), departmentId));
            }
            if (active != null) {
                predicates.add(cb.equal(root.get("active"), active));
            }
            if (cleanQuery != null) {
                String pattern = "%" + cleanQuery + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("fullName")), pattern),
                        cb.like(cb.lower(root.get("employeeCode")), pattern),
                        cb.like(cb.lower(root.get("email")), pattern),
                        cb.like(cb.lower(root.get("keycloakUserId")), pattern)));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<Employee> page = employeeRepository.findAll(spec, validated);
        Map<String, CustodianSummaryResponse> enrichedBySubject = enrichBySubject(page.getContent());
        return PageResponse.from(page.map(emp -> enrichedBySubject.get(emp.getKeycloakUserId())));
    }

    @Transactional(readOnly = true)
    public List<CustodianSummaryResponse> listForDepartment(Long departmentId, boolean activeOnly) {
        departmentService.requireDepartment(departmentId);
        List<String> custodianSubjects = userRoleAssignmentRepository
                .findDistinctUserIdsByActorCategory(ActorCategory.DEPARTMENT_CUSTODIAN);
        if (custodianSubjects.isEmpty()) {
            return List.of();
        }

        Set<String> custodianSet = Set.copyOf(custodianSubjects);
        List<Employee> deptEmployees = employeeRepository.findByDepartmentIdOrderByFullNameAsc(departmentId).stream()
                .filter(emp -> emp.getKeycloakUserId() != null && custodianSet.contains(emp.getKeycloakUserId()))
                .filter(emp -> !activeOnly || emp.isActive())
                .toList();

        Map<String, CustodianSummaryResponse> enriched = enrichBySubject(deptEmployees);
        return deptEmployees.stream()
                .map(emp -> enriched.get(emp.getKeycloakUserId()))
                .filter(c -> !activeOnly || c.active())
                .toList();
    }

    @Transactional(readOnly = true)
    public DepartmentSummaryResponse getDepartmentSummary(Long departmentId) {
        Department dept = departmentService.requireDepartment(departmentId);
        List<CustodianSummaryResponse> custodians = listForDepartment(departmentId, false);
        long activeCustodians = custodians.stream().filter(CustodianSummaryResponse::active).count();
        long totalEmployees = employeeRepository.findByDepartmentIdOrderByFullNameAsc(departmentId).size();
        long activeAssignedAssets = assignmentRepository.countByDepartmentIdAndStatus(departmentId, AssignmentStatus.ACTIVE);
        long pendingAssets = assignmentRepository.countByDepartmentIdAndStatus(departmentId, AssignmentStatus.PENDING_CONFIRMATION);
        long totalAssignments = assignmentRepository.countByDepartmentId(departmentId);

        return new DepartmentSummaryResponse(
                DepartmentResponse.from(dept),
                activeCustodians,
                totalEmployees,
                activeAssignedAssets,
                pendingAssets,
                totalAssignments,
                custodians);
    }

    @Transactional(readOnly = true)
    public CustodianSummaryResponse getCustodian(String keycloakUserId, Authentication authentication) {
        String cleanUserId = requireCleanUserId(keycloakUserId);
        enforceSelfOrPrivilegedAccess(cleanUserId, authentication);

        Employee employee = employeeRepository.findWithDepartmentByKeycloakUserId(cleanUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Custodian not found: " + cleanUserId));
        return enrichBySubject(List.of(employee)).get(cleanUserId);
    }

    @Transactional
    public CustodianSummaryResponse associateDepartment(
            String keycloakUserId,
            AssociateCustodianDepartmentRequest request,
            String actorSubjectId) {
        String cleanUserId = requireCleanUserId(keycloakUserId);

        boolean hasCustodianRole = userRoleAssignmentRepository
                .existsActiveRoleForUserAndActorCategory(cleanUserId, ActorCategory.DEPARTMENT_CUSTODIAN);
        if (!hasCustodianRole) {
            throw new BusinessRuleException(
                    "CUSTODIAN_ROLE_REQUIRED",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Only users with the DEPARTMENT_CUSTODIAN role can be associated with a department as custodians.");
        }

        Department targetDept = departmentService.requireDepartment(request.departmentId());
        if (!targetDept.isActive()) {
            throw new BusinessRuleException(
                    "DEPARTMENT_INACTIVE",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Department '" + targetDept.getCode() + "' is inactive and cannot receive custodians.");
        }

        UserAccount userAccount = userAccountRepository.findByKeycloakUserId(cleanUserId).orElse(null);
        if (userAccount != null && userAccount.getStatus() == UserAccountStatus.INACTIVE) {
            throw new BusinessRuleException(
                    "CUSTODIAN_INACTIVE",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Cannot associate an inactive user account as an active custodian.");
        }
        if (userAccount != null) {
            userAccount.assignDepartment(targetDept);
            userAccountRepository.saveAndFlush(userAccount);
        }

        Employee existing = employeeRepository.findWithDepartmentByKeycloakUserId(cleanUserId).orElse(null);
        Long previousDepartmentId = existing != null && existing.getDepartment() != null
                ? existing.getDepartment().getId()
                : null;

        Employee saved;
        if (existing != null) {
            if (!existing.isActive()) {
                throw new BusinessRuleException(
                        "CUSTODIAN_INACTIVE",
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "Custodian employee profile is inactive. Activate it before updating department association.");
            }
            String resolvedName = nonBlankOrDefault(request.fullName(), existing.getFullName());
            String resolvedEmail = request.email() != null ? blankToNull(request.email()) : existing.getEmail();
            String resolvedPhone = request.phone() != null ? blankToNull(request.phone()) : existing.getPhone();
            String resolvedJobTitle = request.jobTitle() != null ? blankToNull(request.jobTitle()) : existing.getJobTitle();
            existing.updateDetails(resolvedName, resolvedEmail, resolvedPhone, resolvedJobTitle, targetDept, cleanUserId);
            saved = employeeRepository.saveAndFlush(existing);
        } else {
            String rawCode = request.employeeCode();
            if (rawCode == null || rawCode.isBlank()) {
                throw new BusinessRuleException(
                        "EMPLOYEE_CODE_REQUIRED",
                        HttpStatus.BAD_REQUEST,
                        "Employee code is required when registering a custodian for the first time.");
            }
            String normalizedCode = Employee.normalizeCode(rawCode);
            if (employeeRepository.existsByEmployeeCodeIgnoreCase(normalizedCode)) {
                throw new ResourceConflictException(
                        "EMPLOYEE_CODE_EXISTS",
                        "Employee with code '" + normalizedCode + "' already exists.");
            }
            String resolvedName = nonBlankOrDefault(
                    request.fullName(),
                    userAccount != null ? nonBlankOrDefault(userAccount.getFullName(), userAccount.getUsername()) : null);
            if (resolvedName == null || resolvedName.isBlank()) {
                throw new BusinessRuleException(
                        "FULL_NAME_REQUIRED",
                        HttpStatus.BAD_REQUEST,
                        "Full name is required when registering a custodian.");
            }
            String resolvedEmail = request.email() != null
                    ? blankToNull(request.email())
                    : (userAccount != null ? userAccount.getEmail() : null);
            String resolvedPhone = request.phone() != null
                    ? blankToNull(request.phone())
                    : (userAccount != null ? userAccount.getPhone() : null);
            String resolvedJobTitle = nonBlankOrDefault(request.jobTitle(), "Department Custodian");
            saved = employeeRepository.saveAndFlush(Employee.create(
                    normalizedCode,
                    resolvedName,
                    resolvedEmail,
                    resolvedPhone,
                    resolvedJobTitle,
                    targetDept,
                    cleanUserId));
        }

        if (previousDepartmentId == null || !previousDepartmentId.equals(targetDept.getId())) {
            departmentHistoryRepository.findByEmployeeIdAndActiveTrue(saved.getId()).ifPresent(open -> {
                open.close("Reassigned to department " + targetDept.getCode());
                departmentHistoryRepository.saveAndFlush(open);
            });
            departmentHistoryRepository.saveAndFlush(EmployeeDepartmentHistory.open(
                    saved,
                    targetDept,
                    actorSubjectId,
                    nonBlankOrDefault(request.reason(), "Custodian department association updated")));
        }

        auditPublisher.publish("CUSTODIAN", saved.getId(), "ASSOCIATE_CUSTODIAN_DEPARTMENT",
                Map.of(
                        "keycloakUserId", cleanUserId,
                        "departmentId", targetDept.getId(),
                        "departmentCode", targetDept.getCode(),
                        "previousDepartmentId", previousDepartmentId != null ? previousDepartmentId : 0L));

        return enrichBySubject(List.of(saved)).get(cleanUserId);
    }

    @Transactional(readOnly = true)
    public List<EmployeeDepartmentHistoryResponse> getDepartmentHistory(
            String keycloakUserId,
            Authentication authentication) {
        String cleanUserId = requireCleanUserId(keycloakUserId);
        enforceSelfOrPrivilegedAccess(cleanUserId, authentication);

        Employee employee = employeeRepository.findWithDepartmentByKeycloakUserId(cleanUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Custodian not found: " + cleanUserId));
        return departmentHistoryRepository.findByEmployeeIdOrderByAssignedAtDescIdDesc(employee.getId())
                .stream()
                .map(EmployeeDepartmentHistoryResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<AssetAssignmentResponse> listCustodianAssets(
            String keycloakUserId,
            AssignmentStatus status,
            Pageable pageable,
            Authentication authentication) {
        String cleanUserId = requireCleanUserId(keycloakUserId);
        enforceSelfOrPrivilegedAccess(cleanUserId, authentication);
        Pageable validated = PageableValidator.validate(pageable, ASSIGNMENT_SORT_FIELDS, ASSIGNMENT_DEFAULT_SORT);
        return PageResponse.from(assignmentRepository
                .search(null, null, cleanUserId, status, validated)
                .map(AssetAssignmentResponse::from));
    }

    @Transactional
    public void deleteCustodian(String keycloakUserId) {
        String cleanUserId = requireCleanUserId(keycloakUserId);
        Employee employee = employeeRepository.findWithDepartmentByKeycloakUserId(cleanUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Custodian not found: " + cleanUserId));
        boolean hasHistory = assignmentRepository.existsByCustodianSubjectId(cleanUserId)
                || transferRepository.existsByFromCustodianSubjectIdOrToCustodianSubjectIdOrRequestedBySubjectId(
                        cleanUserId, cleanUserId, cleanUserId)
                || departmentHistoryRepository.existsByEmployeeId(employee.getId());
        if (hasHistory) {
            throw new ResourceConflictException(
                    "CUSTODIAN_HAS_HISTORY",
                    "Custodians with asset assignments, transfer records, or department history cannot be deleted. Deactivate the account instead.");
        }
        throw new ResourceConflictException(
                "CUSTODIAN_DELETE_UNSUPPORTED",
                "Custodian records preserve operational accountability and must be deactivated instead of deleted.");
    }

    private Map<String, CustodianSummaryResponse> enrichBySubject(List<Employee> employees) {
        List<String> subjects = employees.stream()
                .map(Employee::getKeycloakUserId)
                .filter(s -> s != null && !s.isBlank())
                .distinct()
                .toList();
        if (subjects.isEmpty()) {
            return Map.of();
        }

        Map<String, UserAccount> accountBySubject = new HashMap<>();
        for (UserAccount ua : userAccountRepository.findByKeycloakUserIdIn(subjects)) {
            accountBySubject.put(ua.getKeycloakUserId(), ua);
        }

        Map<String, List<String>> rolesBySubject = new HashMap<>();
        for (Object[] row : userRoleAssignmentRepository.findActiveRoleNamesByUserIds(subjects)) {
            String uid = (String) row[0];
            String roleName = (String) row[1];
            rolesBySubject.computeIfAbsent(uid, k -> new ArrayList<>()).add(roleName);
        }

        Map<String, Long> activeCountBySubject = new HashMap<>();
        Map<String, Long> pendingCountBySubject = new HashMap<>();
        for (Object[] row : assignmentRepository.countByCustodianSubjectsAndStatuses(
                subjects, List.of(AssignmentStatus.ACTIVE, AssignmentStatus.PENDING_CONFIRMATION))) {
            String uid = (String) row[0];
            AssignmentStatus st = (AssignmentStatus) row[1];
            Long count = ((Number) row[2]).longValue();
            if (st == AssignmentStatus.ACTIVE) {
                activeCountBySubject.put(uid, count);
            } else if (st == AssignmentStatus.PENDING_CONFIRMATION) {
                pendingCountBySubject.put(uid, count);
            }
        }

        Map<String, CustodianSummaryResponse> result = new HashMap<>();
        for (Employee emp : employees) {
            String uid = emp.getKeycloakUserId();
            if (uid == null) {
                continue;
            }
            result.put(uid, CustodianSummaryResponse.from(
                    emp,
                    accountBySubject.get(uid),
                    rolesBySubject.getOrDefault(uid, List.of()),
                    activeCountBySubject.getOrDefault(uid, 0L),
                    pendingCountBySubject.getOrDefault(uid, 0L)));
        }
        return result;
    }

    private static void enforceSelfOrPrivilegedAccess(String targetSubjectId, Authentication authentication) {
        String caller = SecuritySubjectUtils.requireSubject(authentication);
        if (caller.equals(targetSubjectId)) {
            return;
        }
        boolean hasPrivilegedAccess = authentication != null && (
                com.asseterp.common.security.SecuritySubjectUtils.hasRole(authentication, com.asseterp.common.security.CommonRoles.SYSTEM_ADMIN)
                || com.asseterp.common.security.SecuritySubjectUtils.hasRole(authentication, com.asseterp.common.security.CommonRoles.ASSET_OFFICER)
                || com.asseterp.common.security.SecuritySubjectUtils.hasRole(authentication, com.asseterp.common.security.CommonRoles.AUTHORIZED_MANAGER)
                || com.asseterp.common.security.SecuritySubjectUtils.hasRole(authentication, com.asseterp.common.security.CommonRoles.AUDITOR)
                || com.asseterp.common.security.SecuritySubjectUtils.hasRole(authentication, com.asseterp.common.security.CommonRoles.WORKSHOP_TECHNICIAN)
                || com.asseterp.common.security.SecuritySubjectUtils.hasRole(authentication, com.asseterp.common.security.CommonRoles.STORE_OFFICER)
                || com.asseterp.common.security.SecuritySubjectUtils.hasRole(authentication, com.asseterp.common.security.CommonRoles.INTERNAL_SERVICE));
        if (!hasPrivilegedAccess) {
            throw new ForbiddenOperationException(
                    "CUSTODIAN_SCOPE_FORBIDDEN",
                    "You may only view your own custodian record and assigned assets.");
        }
    }

    private static String requireCleanUserId(String keycloakUserId) {
        String clean = keycloakUserId != null ? keycloakUserId.trim() : "";
        if (clean.isBlank()) {
            throw new BusinessRuleException(
                    "INVALID_USER_ID",
                    HttpStatus.BAD_REQUEST,
                    "Custodian Keycloak user ID is required.");
        }
        return clean;
    }

    private static String nonBlankOrDefault(String candidate, String fallback) {
        if (candidate != null && !candidate.isBlank()) {
            return candidate.trim();
        }
        return fallback;
    }

    private static String blankToNull(String val) {
        return val != null && !val.isBlank() ? val.trim() : null;
    }
}
