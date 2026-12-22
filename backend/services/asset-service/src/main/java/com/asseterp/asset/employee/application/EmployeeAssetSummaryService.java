package com.asseterp.asset.employee.application;

import com.asseterp.asset.activity.api.dto.OperationalActivityResponse;
import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.assignment.api.dto.AssetAssignmentResponse;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.employee.api.dto.EmployeeAssetSummaryDtos.AssignedAccessoryHolding;
import com.asseterp.asset.employee.api.dto.EmployeeAssetSummaryDtos.EmployeeAssetSummaryResponse;
import com.asseterp.asset.employee.domain.Employee;
import com.asseterp.asset.employee.persistence.EmployeeRepository;
import com.asseterp.asset.inventory.domain.InventoryTransaction;
import com.asseterp.asset.inventory.persistence.InventoryTransactionRepository;
import com.asseterp.asset.software.api.dto.LicenseAllocationResponse;
import com.asseterp.asset.software.domain.LicenseAllocation;
import com.asseterp.asset.software.domain.LicenseAllocationStatus;
import com.asseterp.asset.software.persistence.LicenseAllocationRepository;
import com.asseterp.asset.user.domain.UserAccount;
import com.asseterp.asset.user.domain.UserAccountStatus;
import com.asseterp.asset.user.persistence.UserAccountRepository;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.security.CommonRoles;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EmployeeAssetSummaryService {

    private final EmployeeRepository employeeRepository;
    private final UserAccountRepository userAccountRepository;
    private final AssetAssignmentRepository assignmentRepository;
    private final LicenseAllocationRepository allocationRepository;
    private final InventoryTransactionRepository inventoryTxRepository;
    private final OperationalActivityService activityService;

    public EmployeeAssetSummaryService(
            EmployeeRepository employeeRepository,
            UserAccountRepository userAccountRepository,
            AssetAssignmentRepository assignmentRepository,
            LicenseAllocationRepository allocationRepository,
            InventoryTransactionRepository inventoryTxRepository,
            OperationalActivityService activityService) {
        this.employeeRepository = employeeRepository;
        this.userAccountRepository = userAccountRepository;
        this.assignmentRepository = assignmentRepository;
        this.allocationRepository = allocationRepository;
        this.inventoryTxRepository = inventoryTxRepository;
        this.activityService = activityService;
    }

    @Transactional(readOnly = true)
    public EmployeeAssetSummaryResponse getSummary(String targetKeycloakUserId, Authentication auth) {
        String caller = SecuritySubjectUtils.requireSubject(auth);
        String resolvedSubject = "me".equalsIgnoreCase(targetKeycloakUserId)
                ? caller
                : targetKeycloakUserId.trim();

        if (isCustodianOnly(auth) && !caller.equals(resolvedSubject)) {
            throw new ForbiddenOperationException("Department custodians may only view their own asset summary.");
        }

        Employee emp = employeeRepository.findWithDepartmentByKeycloakUserId(resolvedSubject).orElse(null);
        UserAccount ua = userAccountRepository.findByKeycloakUserId(resolvedSubject).orElse(null);

        List<AssetAssignment> activeAndPending = new ArrayList<>();
        activeAndPending.addAll(assignmentRepository.findByCustodianSubjectIdAndStatusOrderByAssignedAtDesc(
                resolvedSubject, AssignmentStatus.ACTIVE));
        activeAndPending.addAll(assignmentRepository.findByCustodianSubjectIdAndStatusOrderByAssignedAtDesc(
                resolvedSubject, AssignmentStatus.PENDING_CONFIRMATION));
        List<AssetAssignmentResponse> activeHardware = activeAndPending.stream()
                .map(AssetAssignmentResponse::from)
                .toList();

        List<AssetAssignmentResponse> historicalHardware = assignmentRepository
                .findByCustodianSubjectIdAndStatusOrderByAssignedAtDesc(resolvedSubject, AssignmentStatus.ENDED)
                .stream()
                .map(AssetAssignmentResponse::from)
                .toList();

        List<LicenseAllocationResponse> activeLicenses = emp == null ? List.of() : allocationRepository
                .findByStatus(LicenseAllocationStatus.ACTIVE).stream()
                .filter(la -> la.getEmployee() != null && la.getEmployee().getId().equals(emp.getId()))
                .map(LicenseAllocationResponse::from)
                .toList();

        List<LicenseAllocationResponse> releasedLicenses = emp == null ? List.of() : allocationRepository
                .findByStatus(LicenseAllocationStatus.DEALLOCATED).stream()
                .filter(la -> la.getEmployee() != null && la.getEmployee().getId().equals(emp.getId()))
                .map(LicenseAllocationResponse::from)
                .toList();

        Map<Long, Integer> netAccessoryQty = new LinkedHashMap<>();
        Map<Long, InventoryTransaction> latestTxByItem = new LinkedHashMap<>();
        for (InventoryTransaction tx : inventoryTxRepository.findByCustodianSubjectIdOrderByOccurredAtDescIdDesc(resolvedSubject)) {
            Long itemId = tx.getInventoryItem().getId();
            latestTxByItem.putIfAbsent(itemId, tx);
            int delta = switch (tx.getTransactionType()) {
                case ISSUE -> Math.abs(tx.getQuantityDelta());
                case RETURN -> -Math.abs(tx.getQuantityDelta());
                default -> 0;
            };
            netAccessoryQty.merge(itemId, delta, Integer::sum);
        }
        List<AssignedAccessoryHolding> accessories = new ArrayList<>();
        for (Map.Entry<Long, Integer> e : netAccessoryQty.entrySet()) {
            if (e.getValue() > 0) {
                InventoryTransaction sample = latestTxByItem.get(e.getKey());
                Instant occurredAt = sample.getOccurredAt();
                accessories.add(new AssignedAccessoryHolding(
                        e.getKey(),
                        sample.getInventoryItem().getSku(),
                        sample.getInventoryItem().getName(),
                        sample.getInventoryItem().getUnitOfMeasure(),
                        e.getValue(),
                        occurredAt));
            }
        }

        List<OperationalActivityResponse> recent = activityService.recentForSubject(resolvedSubject, 15);

        String fullName = emp != null ? emp.getFullName() : (ua != null ? ua.getFullName() : resolvedSubject);
        String email = emp != null ? emp.getEmail() : (ua != null ? ua.getEmail() : null);
        Long deptId = emp != null && emp.getDepartment() != null ? emp.getDepartment().getId()
                : (ua != null && ua.getDepartment() != null ? ua.getDepartment().getId() : null);
        String deptCode = emp != null && emp.getDepartment() != null ? emp.getDepartment().getCode()
                : (ua != null && ua.getDepartment() != null ? ua.getDepartment().getCode() : null);
        String deptName = emp != null && emp.getDepartment() != null ? emp.getDepartment().getName()
                : (ua != null && ua.getDepartment() != null ? ua.getDepartment().getName() : null);
        boolean active = emp != null ? emp.isActive() : (ua == null || ua.getStatus() == UserAccountStatus.ACTIVE);

        return new EmployeeAssetSummaryResponse(
                resolvedSubject,
                emp != null ? emp.getId() : null,
                emp != null ? emp.getEmployeeCode() : null,
                fullName,
                email,
                deptId,
                deptCode,
                deptName,
                active,
                activeHardware,
                activeLicenses,
                accessories,
                historicalHardware,
                releasedLicenses,
                recent);
    }

    private boolean isCustodianOnly(Authentication auth) {
        List<String> roles = SecuritySubjectUtils.extractRoleNames(auth);
        return roles.contains(CommonRoles.DEPARTMENT_CUSTODIAN)
                && !roles.contains(CommonRoles.SYSTEM_ADMIN)
                && !roles.contains(CommonRoles.ASSET_OFFICER)
                && !roles.contains(CommonRoles.STORE_OFFICER)
                && !roles.contains(CommonRoles.WORKSHOP_TECHNICIAN)
                && !roles.contains(CommonRoles.AUTHORIZED_MANAGER)
                && !roles.contains(CommonRoles.AUDITOR);
    }
}
