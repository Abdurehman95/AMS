package com.asseterp.asset.rbac.persistence;

import com.asseterp.asset.rbac.domain.ActorCategory;
import com.asseterp.asset.rbac.domain.UserRoleAssignment;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRoleAssignmentRepository
        extends JpaRepository<UserRoleAssignment, Long>, JpaSpecificationExecutor<UserRoleAssignment> {

    long countByRoleId(Long roleId);

    @Query("""
            SELECT u.role.id, COUNT(u.id)
            FROM UserRoleAssignment u
            WHERE u.role.id IN :roleIds
            GROUP BY u.role.id
            """)
    List<Object[]> countAssignmentsByRoleIds(@Param("roleIds") Collection<Long> roleIds);

    List<UserRoleAssignment> findByKeycloakUserIdOrderByAssignedAtDesc(String keycloakUserId);

    List<UserRoleAssignment> findByRoleIdOrderByAssignedAtDesc(Long roleId);

    void deleteByKeycloakUserId(String keycloakUserId);

    @Query("""
            SELECT DISTINCT u.keycloakUserId
            FROM UserRoleAssignment u
            WHERE u.role.actorCategory = :actorCategory AND u.role.active = TRUE
            """)
    List<String> findDistinctUserIdsByActorCategory(@Param("actorCategory") ActorCategory actorCategory);
}

