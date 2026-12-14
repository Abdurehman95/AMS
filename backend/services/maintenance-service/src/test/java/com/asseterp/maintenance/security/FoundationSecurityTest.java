package com.asseterp.maintenance.security;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.common.error.GlobalExceptionHandler;
import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.asseterp.maintenance.api.FoundationController;
import com.asseterp.maintenance.config.SecurityConfig;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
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
    void returns401WithoutToken() throws Exception {
        mockMvc.perform(get("/internal/foundation/status"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHENTICATED"));
    }

    @Test
    void returns403ForUnauthorizedRole() throws Exception {
        mockMvc.perform(get("/internal/foundation/status")
                        .with(keycloakJwt("user-store", "STORE_OFFICER")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("ACCESS_DENIED"));
    }

    @Test
    void returns200ForWorkshopTechnician() throws Exception {
        mockMvc.perform(get("/internal/foundation/status")
                        .with(keycloakJwt("user-tech", "WORKSHOP_TECHNICIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.service").value("maintenance-service"));
    }
}
