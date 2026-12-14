package com.asseterp.common.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

class KeycloakRealmRoleConverterTest {

    private final KeycloakRealmRoleConverter converter = new KeycloakRealmRoleConverter();

    @Test
    void convertsRealmAccessRolesToRolePrefixedAuthorities() {
        Jwt jwt = Jwt.withTokenValue("token")
                .header("alg", "RS256")
                .subject("sub-123")
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60))
                .claim("realm_access", Map.of("roles", List.of("ASSET_OFFICER", "AUDITOR", "ROLE_SYSTEM_ADMIN")))
                .build();

        AbstractAuthenticationToken token = converter.convert(jwt);

        assertThat(token.getName()).isEqualTo("sub-123");
        assertThat(token.getAuthorities())
                .extracting(GrantedAuthority::getAuthority)
                .containsExactlyInAnyOrder("ROLE_ASSET_OFFICER", "ROLE_AUDITOR", "ROLE_SYSTEM_ADMIN");
    }

    @Test
    void handlesAbsentOrMalformedRealmAccessClaimGracefully() {
        Jwt noClaim = Jwt.withTokenValue("token")
                .header("alg", "RS256")
                .subject("sub-empty")
                .build();
        Jwt wrongShape = Jwt.withTokenValue("token")
                .header("alg", "RS256")
                .subject("sub-bad")
                .claim("realm_access", "not-a-map")
                .build();

        assertThat(converter.convert(noClaim).getAuthorities()).isEmpty();
        assertThat(converter.convert(wrongShape).getAuthorities()).isEmpty();
    }
}

