package com.asseterp.asset.user.application;

import com.asseterp.asset.user.domain.UserAccount;
import com.asseterp.asset.user.persistence.UserAccountRepository;
import java.util.Optional;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Maintains lightweight local user metadata linked by Keycloak subject ID (never stores passwords).
 */
@Service
public class UserAccountSyncService {

    private final UserAccountRepository userAccountRepository;

    public UserAccountSyncService(UserAccountRepository userAccountRepository) {
        this.userAccountRepository = userAccountRepository;
    }

    @Transactional
    public UserAccount syncFromAuthentication(Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof Jwt jwt) || jwt.getSubject() == null) {
            return null;
        }
        String subject = jwt.getSubject();
        String username = jwt.getClaimAsString("preferred_username");
        if (username == null || username.isBlank()) {
            username = subject;
        }
        String email = jwt.getClaimAsString("email");
        String fullName = jwt.getClaimAsString("name");

        Optional<UserAccount> existing = userAccountRepository.findByKeycloakUserId(subject);
        if (existing.isPresent()) {
            UserAccount account = existing.get();
            account.syncProfile(username, email, fullName);
            return userAccountRepository.save(account);
        }
        return userAccountRepository.save(UserAccount.create(subject, username, email, fullName));
    }

    @Transactional(readOnly = true)
    public Optional<UserAccount> findBySubject(String subjectId) {
        return userAccountRepository.findByKeycloakUserId(subjectId);
    }
}

