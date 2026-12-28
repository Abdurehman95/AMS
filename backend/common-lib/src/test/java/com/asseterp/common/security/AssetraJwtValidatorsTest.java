package com.asseterp.common.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.Jwt;

class AssetraJwtValidatorsTest {

    private static final String ISSUER = "https://auth.assetra.example/realms/asset-erp";
    private static final String AUDIENCE = "asset-erp-api";

    private final OAuth2TokenValidator<Jwt> validator =
            AssetraJwtValidators.buildValidator(ISSUER, AUDIENCE, Set.of("asset-erp-web", "asset-erp-internal"), Duration.ofSeconds(30));

    private Jwt.Builder baseJwt() {
        return Jwt.withTokenValue("mock-jwt")
                .header("alg", "RS256")
                .issuer(ISSUER)
                .subject("user-123")
                .audience(List.of(AUDIENCE))
                .issuedAt(Instant.now().minusSeconds(10))
                .notBefore(Instant.now().minusSeconds(5))
                .expiresAt(Instant.now().plusSeconds(300))
                .claim("typ", "Bearer")
                .claim("azp", "asset-erp-web");
    }

    @Test
    void acceptsValidBearerAccessToken() {
        assertThat(validator.validate(baseJwt().build()).hasErrors()).isFalse();
    }

    @Test
    void rejectsExpiredToken() {
        Jwt expired = baseJwt()
                .issuedAt(Instant.now().minusSeconds(600))
                .notBefore(Instant.now().minusSeconds(600))
                .expiresAt(Instant.now().minusSeconds(120))
                .build();
        assertThat(validator.validate(expired).hasErrors()).isTrue();
    }

    @Test
    void rejectsNotYetValidToken() {
        Jwt future = baseJwt()
                .notBefore(Instant.now().plusSeconds(120))
                .build();
        assertThat(validator.validate(future).hasErrors()).isTrue();
    }

    @Test
    void rejectsUntrustedIssuerOrDifferentRealm() {
        Jwt wrongIssuer = baseJwt()
                .issuer("https://auth.assetra.example/realms/other-realm")
                .build();
        assertThat(validator.validate(wrongIssuer).hasErrors()).isTrue();
    }

    @Test
    void rejectsMissingOrWrongAudience() {
        Jwt wrongAud = baseJwt()
                .audience(List.of("some-other-client"))
                .build();
        assertThat(validator.validate(wrongAud).hasErrors()).isTrue();
    }

    @Test
    void rejectsIdAndRefreshTokenTypes() {
        Jwt idToken = baseJwt().claim("typ", "ID").build();
        Jwt refreshToken = baseJwt().claim("typ", "Refresh").build();
        Jwt offlineToken = baseJwt().claim("typ", "Offline").build();

        assertThat(validator.validate(idToken).hasErrors()).isTrue();
        assertThat(validator.validate(refreshToken).hasErrors()).isTrue();
        assertThat(validator.validate(offlineToken).hasErrors()).isTrue();
    }

    @Test
    void rejectsMissingSubjectAndDisallowedAuthorizedParty() {
        Jwt noSub = baseJwt().subject("").build();
        Jwt badAzp = baseJwt().claim("azp", "rogue-client").build();

        assertThat(validator.validate(noSub).hasErrors()).isTrue();
        assertThat(validator.validate(badAzp).hasErrors()).isTrue();
    }
}
