package com.asseterp.common.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.client.RestClient;

class RemotePermissionAuthorizationServiceTest {

    private JwtAuthenticationToken authWithRole(String role) {
        Jwt jwt = Jwt.withTokenValue("valid-bearer-token")
                .header("alg", "RS256")
                .subject("user-1")
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .claim("realm_access", Map.of("roles", List.of(role)))
                .build();
        return new JwtAuthenticationToken(jwt, List.of(new SimpleGrantedAuthority("ROLE_" + role)), "user-1");
    }

    @Test
    void failsClosedWhenAssetServiceIsUnreachableByDefault() {
        RemotePermissionAuthorizationService service =
                new RemotePermissionAuthorizationService(RestClient.builder(), "http://127.0.0.1:1");

        assertThat(service.hasPermission(authWithRole("ASSET_OFFICER"), "ASSET_CREATE")).isFalse();
        assertThat(service.hasAnyPermission(authWithRole("SYSTEM_ADMIN"), "ROLE_READ", "ROLE_UPDATE")).isFalse();
    }

    @Test
    void allowsInternalServiceRoleWithoutRemoteLookup() {
        RemotePermissionAuthorizationService service =
                new RemotePermissionAuthorizationService(RestClient.builder(), "http://127.0.0.1:1");

        assertThat(service.hasPermission(authWithRole(CommonRoles.INTERNAL_SERVICE), "ANY_PERMISSION")).isTrue();
    }

    @Test
    void allowsExplicitFallbackOnlyWhenOptedInForIsolatedTests() {
        RemotePermissionAuthorizationService service =
                new RemotePermissionAuthorizationService(RestClient.builder(), "", true);

        assertThat(service.hasPermission(authWithRole("AUDITOR"), "AUDIT_LOGS_VIEW")).isTrue();
        assertThat(service.hasPermission(authWithRole("AUDITOR"), "ASSET_CREATE")).isFalse();
    }
}
