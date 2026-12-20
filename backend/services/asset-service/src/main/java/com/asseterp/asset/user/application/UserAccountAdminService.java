package com.asseterp.asset.user.application;

import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.department.application.DepartmentService;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.domain.Employee;
import com.asseterp.asset.employee.domain.EmployeeDepartmentHistory;
import com.asseterp.asset.employee.persistence.EmployeeDepartmentHistoryRepository;
import com.asseterp.asset.employee.persistence.EmployeeRepository;
import com.asseterp.asset.rbac.api.dto.AssignUserRolesRequest;
import com.asseterp.asset.rbac.application.UserRoleAssignmentService;
import com.asseterp.asset.rbac.domain.ActorCategory;
import com.asseterp.asset.rbac.persistence.UserRoleAssignmentRepository;
import com.asseterp.asset.user.api.dto.UpdateUserDepartmentAssociationRequest;
import com.asseterp.asset.user.api.dto.UserDepartmentSummaryResponse;
import com.asseterp.asset.user.domain.UserAccount;
import com.asseterp.asset.user.domain.UserAccountStatus;
import com.asseterp.asset.user.persistence.UserAccountRepository;
import com.asseterp.common.error.BusinessRuleException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserAccountAdminService {

    private final UserAccountRepository userAccountRepository;
    private final EmployeeRepository employeeRepository;
    private final EmployeeDepartmentHistoryRepository departmentHistoryRepository;
    private final DepartmentService departmentService;
    private final UserRoleAssignmentService userRoleAssignmentService;
    private final UserRoleAssignmentRepository userRoleAssignmentRepository;
    private final AssetAssignmentRepository assignmentRepository;
    private final AuditPublisher auditPublisher;

    public UserAccountAdminService(
            UserAccountRepository userAccountRepository,
            EmployeeRepository employeeRepository,
            EmployeeDepartmentHistoryRepository departmentHistoryRepository,
            DepartmentService departmentService,
            UserRoleAssignmentService userRoleAssignmentService,
            UserRoleAssignmentRepository userRoleAssignmentRepository,
            AssetAssignmentRepository assignmentRepository,
            AuditPublisher auditPublisher) {
        this.userAccountRepository = userAccountRepository;
        this.employeeRepository = employeeRepository;
        this.departmentHistoryRepository = departmentHistoryRepository;
        this.departmentService = departmentService;
        this.userRoleAssignmentService = userRoleAssignmentService;
        this.userRoleAssignmentRepository = userRoleAssignmentRepository;
        this.assignmentRepository = assignmentRepository;
        this.auditPublisher = auditPublisher;
    }

    @Transactional(readOnly = true)
    public List<UserDepartmentSummaryResponse> listUserDirectory() {
        List<UserAccount> accounts = userAccountRepository.findAllWithDepartment();
        if (accounts.isEmpty()) {
            return List.of();
        }
        List<String> subjects = accounts.stream()
                .map(UserAccount::getKeycloakUserId)
                .distinct()
                .toList();

        Map<String, Employee> employeeBySubject = new HashMap<>();
        for (Employee emp : employeeRepository.findByKeycloakUserIdIn(subjects)) {
            if (emp.getKeycloakUserId() != null) {
                employeeBySubject.put(emp.getKeycloakUserId(), emp);
            }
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

        return accounts.stream()
                .map(acc -> {
                    String uid = acc.getKeycloakUserId();
                    return UserDepartmentSummaryResponse.from(
                            acc,
                            employeeBySubject.get(uid),
                            rolesBySubject.getOrDefault(uid, List.of()),
                            activeCountBySubject.getOrDefault(uid, 0L),
                            pendingCountBySubject.getOrDefault(uid, 0L));
                })
                .toList();
    }

    @Transactional
    public UserDepartmentSummaryResponse updateUserAssociation(
            String keycloakUserId,
            UpdateUserDepartmentAssociationRequest request,
            String actorSubjectId) {
        String cleanUserId = keycloakUserId != null ? keycloakUserId.trim() : "";
        if (cleanUserId.isBlank()) {
            throw new BusinessRuleException(
                    "INVALID_USER_ID",
                    HttpStatus.BAD_REQUEST,
                    "Keycloak user subject ID is required.");
        }

        String resolvedUsername = nonBlankOrDefault(request.username(), cleanUserId);

        if (request.roleNames() != null) {
            userRoleAssignmentService.assignUserRoles(
                    cleanUserId,
                    new AssignUserRolesRequest(resolvedUsername, null, request.roleNames()),
                    actorSubjectId);
        }

        boolean isCustodian = userRoleAssignmentRepository
                .existsActiveRoleForUserAndActorCategory(cleanUserId, ActorCategory.DEPARTMENT_CUSTODIAN);

        if (isCustodian && request.departmentId() == null) {
            throw new BusinessRuleException(
                    "DEPARTMENT_REQUIRED_FOR_CUSTODIAN",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "An active department is required for users with the DEPARTMENT_CUSTODIAN role.");
        }

        Department targetDept = null;
        if (request.departmentId() != null) {
            targetDept = departmentService.requireDepartment(request.departmentId());
            if (!targetDept.isActive()) {
                throw new BusinessRuleException(
                        "DEPARTMENT_INACTIVE",
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "Department '" + targetDept.getCode() + "' is inactive and cannot be assigned.");
            }
        }

        UserAccount account = userAccountRepository.findByKeycloakUserId(cleanUserId)
                .orElseGet(() -> UserAccount.create(
                        cleanUserId,
                        resolvedUsername,
                        blankToNull(request.email()),
                        nonBlankOrDefault(request.fullName(), resolvedUsername)));

        account.syncProfile(
                blankToNull(request.username()),
                blankToNull(request.email()),
                blankToNull(request.fullName()));
        if (request.enabled() != null) {
            account.updateStatus(Boolean.TRUE.equals(request.enabled())
                    ? UserAccountStatus.ACTIVE
                    : UserAccountStatus.INACTIVE);
        }
        account.assignDepartment(targetDept);
        UserAccount savedAccount = userAccountRepository.saveAndFlush(account);

        Employee employee = employeeRepository.findWithDepartmentByKeycloakUserId(cleanUserId).orElse(null);
        if (employee != null) {
            Long previousDeptId = employee.getDepartment() != null ? employee.getDepartment().getId() : null;
            String empName = nonBlankOrDefault(request.fullName(), employee.getFullName());
            String empEmail = request.email() != null ? blankToNull(request.email()) : employee.getEmail();
            employee.updateDetails(
                    empName,
                    empEmail,
                    employee.getPhone(),
                    isCustodian ? nonBlankOrDefault(employee.getJobTitle(), "Department Custodian") : employee.getJobTitle(),
                    targetDept,
                    cleanUserId);
            if (request.enabled() != null) {
                if (Boolean.TRUE.equals(request.enabled())) {
                    employee.activate();
                } else {
                    employee.deactivate();
                }
            }
            employee = employeeRepository.saveAndFlush(employee);
            recordDepartmentTransition(
                    employee,
                    previousDeptId,
                    targetDept,
                    actorSubjectId,
                    nonBlankOrDefault(request.reason(), "Updated via User Accounts management"));
        } else if (targetDept != null) {
            String code = generateUniqueEmployeeCode(savedAccount.getUsername());
            String empName = nonBlankOrDefault(savedAccount.getFullName(), savedAccount.getUsername());
            Employee created = Employee.create(
                    code,
                    empName,
                    savedAccount.getEmail(),
                    savedAccount.getPhone(),
                    isCustodian ? "Department Custodian" : "Staff",
                    targetDept,
                    cleanUserId);
            if (Boolean.FALSE.equals(request.enabled())) {
                created.deactivate();
            }
            employee = employeeRepository.saveAndFlush(created);
            recordDepartmentTransition(
                    employee,
                    null,
                    targetDept,
                    actorSubjectId,
                    nonBlankOrDefault(request.reason(), "Initial department association via User Accounts"));
        }

        auditPublisher.publish("USER_ACCOUNT", savedAccount.getId(), "UPDATE_USER_DEPARTMENT_ASSOCIATION",
                Map.of(
                        "keycloakUserId", cleanUserId,
                        "departmentId", targetDept != null ? targetDept.getId() : 0L,
                        "custodian", isCustodian));

        List<String> activeRoles = userRoleAssignmentRepository
                .findActiveRoleNamesByUserIds(List.of(cleanUserId))
                .stream()
                .map(r -> (String) r[1])
                .toList();
        long activeAssets = assignmentRepository.countByCustodianSubjectIdAndStatus(
                cleanUserId, AssignmentStatus.ACTIVE);
        long pendingAssets = assignmentRepository.countByCustodianSubjectIdAndStatus(
                cleanUserId, AssignmentStatus.PENDING_CONFIRMATION);

        return UserDepartmentSummaryResponse.from(
                savedAccount, employee, activeRoles, activeAssets, pendingAssets);
    }

    private void recordDepartmentTransition(
            Employee employee,
            Long previousDeptId,
            Department nextDept,
            String actorSubjectId,
            String reason) {
        Long nextDeptId = nextDept != null ? nextDept.getId() : null;
        if (previousDeptId == null && nextDeptId == null) {
            return;
        }
        if (previousDeptId != null && previousDeptId.equals(nextDeptId)) {
            return;
        }
        departmentHistoryRepository.findByEmployeeIdAndActiveTrue(employee.getId()).ifPresent(open -> {
            open.close(reason);
            departmentHistoryRepository.saveAndFlush(open);
        });
        if (nextDept != null) {
            departmentHistoryRepository.saveAndFlush(
                    EmployeeDepartmentHistory.open(employee, nextDept, actorSubjectId, reason));
        }
    }

    private String generateUniqueEmployeeCode(String username) {
        String cleaned = username != null
                ? username.replaceAll("[^a-zA-Z0-9]", "").toUpperCase(Locale.ROOT)
                : "USR";
        if (cleaned.isBlank()) {
            cleaned = "USR";
        }
        String prefix = "USR-" + cleaned.substring(0, Math.min(cleaned.length(), 18));
        if (!employeeRepository.existsByEmployeeCodeIgnoreCase(prefix)) {
            return prefix;
        }
        for (int i = 2; i <= 9999; i++) {
            String candidate = prefix.substring(0, Math.min(prefix.length(), 22)) + "-" + i;
            if (!employeeRepository.existsByEmployeeCodeIgnoreCase(candidate)) {
                return candidate;
            }
        }
        return "USR-" + Long.toHexString(System.currentTimeMillis()).toUpperCase(Locale.ROOT);
    }

    private static String nonBlankOrDefault(String candidate, String fallback) {
        return candidate != null && !candidate.isBlank() ? candidate.trim() : fallback;
    }

    private static String blankToNull(String val) {
        return val != null && !val.isBlank() ? val.trim() : null;
    }
}

