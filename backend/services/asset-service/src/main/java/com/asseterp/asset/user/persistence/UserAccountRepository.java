package com.asseterp.asset.user.persistence;

import com.asseterp.asset.user.domain.UserAccount;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface UserAccountRepository extends JpaRepository<UserAccount, Long> {

    @EntityGraph(attributePaths = {"department"})
    Optional<UserAccount> findByKeycloakUserId(String keycloakUserId);

    boolean existsByKeycloakUserId(String keycloakUserId);

    @EntityGraph(attributePaths = {"department"})
    List<UserAccount> findByKeycloakUserIdIn(Collection<String> keycloakUserIds);

    @Query("SELECT ua FROM UserAccount ua LEFT JOIN FETCH ua.department ORDER BY ua.username ASC")
    List<UserAccount> findAllWithDepartment();
}

