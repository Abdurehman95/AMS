package com.asseterp.common.security;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtIssuerValidator;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;

/**
 * Shared production-grade JWT validator builder for all Assetra resource servers.
 * Enforces:
 * <ul>
 *   <li>Timestamp bounds ({@code exp} and {@code nbf}) with configurable clock skew</li>
 *   <li>Exact trusted issuer ({@code iss}) match</li>
 *   <li>Expected audience ({@code aud}) containment when configured</li>
 *   <li>Non-blank subject ({@code sub}) claim</li>
 *   <li>Token type ({@code typ}) validation rejecting ID, Refresh, and Offline tokens</li>
 *   <li>Optional authorized party ({@code azp}) allowlist</li>
 * </ul>
 */
public final class AssetraJwtValidators {

    public static final Duration DEFAULT_CLOCK_SKEW = Duration.ofSeconds(30);
    private static final Set<String> REJECTED_TOKEN_TYPES = Set.of("ID", "REFRESH", "OFFLINE");

    private AssetraJwtValidators() {
    }

    public static OAuth2TokenValidator<Jwt> buildValidator(
            String issuerUri,
            String expectedAudience) {
        return buildValidator(issuerUri, expectedAudience, Set.of(), DEFAULT_CLOCK_SKEW);
    }

    public static OAuth2TokenValidator<Jwt> buildValidator(
            String issuerUri,
            String expectedAudience,
            Set<String> allowedAuthorizedParties,
            Duration clockSkew) {
        List<OAuth2TokenValidator<Jwt>> validators = new ArrayList<>();
        validators.add(new JwtTimestampValidator(clockSkew != null ? clockSkew : DEFAULT_CLOCK_SKEW));

        if (issuerUri != null && !issuerUri.isBlank()) {
            validators.add(new JwtIssuerValidator(issuerUri.trim()));
        }

        validators.add(AssetraJwtValidators::validateSubjectPresent);
        validators.add(AssetraJwtValidators::validateAccessTokenType);

        if (expectedAudience != null && !expectedAudience.isBlank()) {
            validators.add(audienceValidator(expectedAudience.trim()));
        }

        if (allowedAuthorizedParties != null && !allowedAuthorizedParties.isEmpty()) {
            Set<String> normalized = Set.copyOf(allowedAuthorizedParties);
            validators.add(azpValidator(normalized));
        }

        return new DelegatingOAuth2TokenValidator<>(validators);
    }

    public static OAuth2TokenValidator<Jwt> audienceValidator(String expectedAudience) {
        return jwt -> {
            List<String> audiences = jwt.getAudience();
            if (audiences != null && audiences.contains(expectedAudience)) {
                return OAuth2TokenValidatorResult.success();
            }
            return OAuth2TokenValidatorResult.failure(new OAuth2Error(
                    "invalid_token",
                    "The required token audience is missing.",
                    null));
        };
    }

    public static OAuth2TokenValidator<Jwt> azpValidator(Set<String> allowedAzp) {
        return jwt -> {
            String azp = jwt.getClaimAsString("azp");
            if (azp != null && allowedAzp.contains(azp)) {
                return OAuth2TokenValidatorResult.success();
            }
            return OAuth2TokenValidatorResult.failure(new OAuth2Error(
                    "invalid_token",
                    "The token authorized party is not permitted.",
                    null));
        };
    }

    private static OAuth2TokenValidatorResult validateSubjectPresent(Jwt jwt) {
        String sub = jwt.getSubject();
        if (sub != null && !sub.isBlank()) {
            return OAuth2TokenValidatorResult.success();
        }
        return OAuth2TokenValidatorResult.failure(new OAuth2Error(
                "invalid_token",
                "The token subject claim is missing.",
                null));
    }

    private static OAuth2TokenValidatorResult validateAccessTokenType(Jwt jwt) {
        String typ = jwt.getClaimAsString("typ");
        if (typ == null || typ.isBlank()) {
            return OAuth2TokenValidatorResult.success();
        }
        String normalized = typ.trim().toUpperCase(java.util.Locale.ROOT);
        if (REJECTED_TOKEN_TYPES.contains(normalized) || !"BEARER".equals(normalized)) {
            return OAuth2TokenValidatorResult.failure(new OAuth2Error(
                    "invalid_token",
                    "Only Bearer access tokens are accepted.",
                    null));
        }
        return OAuth2TokenValidatorResult.success();
    }
}
