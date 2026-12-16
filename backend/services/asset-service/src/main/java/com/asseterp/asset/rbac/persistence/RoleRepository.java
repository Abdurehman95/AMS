package com.asseterp.asset.rbac.persistence;

import com.asseterp.asset.rbac.domain.Role;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RoleRepository extends JpaRepository<Role, Long>, JpaSpecificationExecutor<Role> {

    boolean existsByNameIgnoreCase(String name);

    @EntityGraph(attributePaths = "permissions")
    Optional<Role> findWithPermissionsById(Long id);

    @EntityGraph(attributePaths = "permissions")
    Optional<Role> findWithPermissionsByNameIgnoreCase(String name);

    @Query("""
            SELECT DISTINCT r
            FROM Role r
            LEFT JOIN FETCH r.permissions
            WHERE r.active = TRUE AND UPPER(r.name) IN :names
            """)
    List<Role> findActiveWithPermissionsByUpperNames(@Param("names") Collection<String> names);

    @EntityGraph(attributePaths = "permissions")
    List<Role> findByIdIn(Collection<Long> ids);

    @EntityGraph(attributePaths = "permissions")
    List<Role> findByNameIn(Collection<String> names);
}

