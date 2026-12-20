package com.asseterp.asset.employee.persistence;

import com.asseterp.asset.employee.domain.EmployeeDepartmentHistory;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmployeeDepartmentHistoryRepository extends JpaRepository<EmployeeDepartmentHistory, Long> {

    @EntityGraph(attributePaths = {"department"})
    Optional<EmployeeDepartmentHistory> findByEmployeeIdAndActiveTrue(Long employeeId);

    @EntityGraph(attributePaths = {"department"})
    List<EmployeeDepartmentHistory> findByEmployeeIdOrderByAssignedAtDescIdDesc(Long employeeId);

    boolean existsByDepartmentId(Long departmentId);

    boolean existsByEmployeeId(Long employeeId);
}

