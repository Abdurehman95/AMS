package com.asseterp.asset.security;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.asset.api.FoundationController;
import com.asseterp.asset.config.SecurityConfig;
import com.asseterp.common.error.GlobalExceptionHandler;
import com.asseterp.common.security.KeycloakRealmRoleConverter;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@WebMvcTest(FoundationController.class)
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
class FoundationSecurityTest {

    private static final KeycloakRealmRoleConverter ROLE_CONVERTER = new KeycloakRealmRoleConverter();

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    private static RequestPostProcessor keycloakJwt(String subject, String... roles) {
        Jwt jwt = Jwt.withTokenValue("test-token")
                .header("alg", "RS256")
                .subject(subject)
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .claim("realm_access", Map.of("roles", List.of(roles)))
                .build();
        return authentication(ROLE_CONVERTER.convert(jwt));
    }

    @Test
    void returns401WhenNoTokenProvided() throws Exception {
        mockMvc.perform(get("/internal/foundation/status").header("X-Correlation-ID", "sec-401"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string("X-Correlation-ID", "sec-401"))
                .andExpect(jsonPath("$.errorCode").value("UNAUTHENTICATED"));
    }

    @Test
    void returns403WhenRoleNotPermitted() throws Exception {
        mockMvc.perform(get("/internal/foundation/status")
                        .with(keycloakJwt("user-custodian", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("ACCESS_DENIED"));
    }

    @Test
    void returns200WhenAuthorizedRolePresent() throws Exception {
        mockMvc.perform(get("/internal/foundation/status")
                        .with(keycloakJwt("user-asset-officer", "ASSET_OFFICER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.service").value("asset-service"))
                .andExpect(jsonPath("$.data.status").value("FOUNDATION_READY"));
    }
}
