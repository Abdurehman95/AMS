package com.asseterp.asset.employee.application;

import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.domain.Employee;
import com.asseterp.asset.employee.persistence.EmployeeRepository;
import com.asseterp.asset.rbac.domain.ActorCategory;
import com.asseterp.asset.rbac.persistence.UserRoleAssignmentRepository;
import com.asseterp.asset.user.application.UserAccountSyncService;
import com.asseterp.asset.user.domain.UserAccount;
import com.asseterp.asset.user.domain.UserAccountStatus;
import com.asseterp.common.error.BusinessRuleException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Shared validation enforcing the organizational relationship:
 * active department -> active custodian with DEPARTMENT_CUSTODIAN role -> custodian assigned to that department.
 */
@Component
public class CustodianEligibilityValidator {

    private final EmployeeRepository employeeRepository;
    private final UserRoleAssignmentRepository userRoleAssignmentRepository;
    private final UserAccountSyncService userAccountSyncService;

    public CustodianEligibilityValidator(
            EmployeeRepository employeeRepository,
            UserRoleAssignmentRepository userRoleAssignmentRepository,
            UserAccountSyncService userAccountSyncService) {
        this.employeeRepository = employeeRepository;
        this.userRoleAssignmentRepository = userRoleAssignmentRepository;
        this.userAccountSyncService = userAccountSyncService;
    }

    public Employee requireEligibleCustodianForDepartment(Department department, String custodianSubjectId) {
        if (department == null || !department.isActive()) {
            String code = department != null ? department.getCode() : "UNKNOWN";
            throw new BusinessRuleException(
                    "DEPARTMENT_INACTIVE",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Department '" + code + "' is inactive and cannot receive custodian assignments.");
        }

        String cleanSubject = custodianSubjectId != null ? custodianSubjectId.trim() : "";
        if (cleanSubject.isBlank()) {
            throw new BusinessRuleException(
                    "CUSTODIAN_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "Custodian subject ID is required.");
        }

        boolean hasCustodianRole = userRoleAssignmentRepository
                .existsActiveRoleForUserAndActorCategory(cleanSubject, ActorCategory.DEPARTMENT_CUSTODIAN);
        if (!hasCustodianRole) {
            throw new BusinessRuleException(
                    "CUSTODIAN_ROLE_REQUIRED",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Selected user must hold the DEPARTMENT_CUSTODIAN role.");
        }

        Employee custodian = employeeRepository.findWithDepartmentByKeycloakUserId(cleanSubject)
                .orElseThrow(() -> new BusinessRuleException(
                        "CUSTODIAN_NOT_REGISTERED",
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "Selected custodian is not associated with any department in the employee directory."));

        if (!custodian.isActive()) {
            throw new BusinessRuleException(
                    "CUSTODIAN_INACTIVE",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Selected custodian employee profile is inactive.");
        }

        UserAccount userAccount = userAccountSyncService.findBySubject(cleanSubject).orElse(null);
        if (userAccount != null && userAccount.getStatus() == UserAccountStatus.INACTIVE) {
            throw new BusinessRuleException(
                    "CUSTODIAN_INACTIVE",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Selected custodian user account is inactive.");
        }

        Department custodianDept = custodian.getDepartment();
        if (custodianDept == null || !custodianDept.getId().equals(department.getId())) {
            throw new BusinessRuleException(
                    "CUSTODIAN_DEPARTMENT_MISMATCH",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Selected custodian does not belong to department '" + department.getCode() + "'.");
        }

        if (!custodianDept.isActive()) {
            throw new BusinessRuleException(
                    "DEPARTMENT_INACTIVE",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Custodian's department '" + custodianDept.getCode() + "' is inactive.");
        }

        return custodian;
    }
}

