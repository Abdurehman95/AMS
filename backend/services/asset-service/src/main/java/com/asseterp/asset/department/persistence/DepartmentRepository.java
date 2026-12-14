package com.asseterp.asset.department.persistence;

import com.asseterp.asset.department.domain.Department;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DepartmentRepository extends JpaRepository<Department, Long> {

    Optional<Department> findByCodeIgnoreCase(String code);

    boolean existsByCodeIgnoreCase(String code);

    @Query("""
            SELECT d FROM Department d
            WHERE (:active IS NULL OR d.active = :active)
              AND (:query IS NULL OR LOWER(d.name) LIKE LOWER(CONCAT('%', :query, '%'))
                   OR LOWER(d.code) LIKE LOWER(CONCAT('%', :query, '%')))
            """)
    Page<Department> search(@Param("active") Boolean active, @Param("query") String query, Pageable pageable);
}

