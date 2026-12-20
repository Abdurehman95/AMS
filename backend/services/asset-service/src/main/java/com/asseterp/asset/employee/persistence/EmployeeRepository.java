package com.asseterp.asset.employee.persistence;

import com.asseterp.asset.employee.domain.Employee;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface EmployeeRepository
        extends JpaRepository<Employee, Long>, JpaSpecificationExecutor<Employee> {

    boolean existsByEmployeeCodeIgnoreCase(String employeeCode);

    Optional<Employee> findByEmployeeCodeIgnoreCase(String employeeCode);

    boolean existsByKeycloakUserId(String keycloakUserId);

    Optional<Employee> findByKeycloakUserId(String keycloakUserId);

    @EntityGraph(attributePaths = "department")
    Optional<Employee> findWithDepartmentByKeycloakUserId(String keycloakUserId);

    @EntityGraph(attributePaths = "department")
    Optional<Employee> findWithDepartmentById(Long id);

    @Override
    @EntityGraph(attributePaths = "department")
    Page<Employee> findAll(Specification<Employee> spec, Pageable pageable);

    boolean existsByDepartmentId(Long departmentId);

    boolean existsByKeycloakUserIdAndIdNot(String keycloakUserId, Long id);

    @EntityGraph(attributePaths = "department")
    List<Employee> findByDepartmentIdOrderByFullNameAsc(Long departmentId);

    @EntityGraph(attributePaths = "department")
    List<Employee> findByKeycloakUserIdIn(java.util.Collection<String> keycloakUserIds);
}

