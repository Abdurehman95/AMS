package com.asseterp.maintenance.security;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.common.error.GlobalExceptionHandler;
import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.asseterp.maintenance.ai.OpenRouterClient;
import com.asseterp.maintenance.ai.OpenRouterDtos.OpenRouterResult;
import com.asseterp.maintenance.ai.api.OpenRouterConnectivityController;
import com.asseterp.maintenance.ai.config.OpenRouterProperties;
import com.asseterp.maintenance.config.SecurityConfig;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@WebMvcTest(OpenRouterConnectivityController.class)
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
@EnableMethodSecurity
class OpenRouterConnectivitySecurityTest {

    private static final KeycloakRealmRoleConverter ROLE_CONVERTER = new KeycloakRealmRoleConverter();
    private static final String FAKE_SECRET = "sk-or-v1-never-expose-me";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @MockitoBean
    private OpenRouterClient openRouterClient;

    private static RequestPostProcessor jwtFor(String subject, String... roles) {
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
    void rejectsUnauthenticatedAccess() throws Exception {
        mockMvc.perform(post("/api/v1/maintenance/ai/connectivity-test"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/maintenance/ai/config-status"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void rejectsNonAdminRoles() throws Exception {
        mockMvc.perform(post("/api/v1/maintenance/ai/connectivity-test")
                        .with(jwtFor("cust-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/maintenance/ai/config-status")
                        .with(jwtFor("officer-1", "ASSET_OFFICER")))
                .andExpect(status().isForbidden());
    }

    @Test
    void allowsSystemAdminWithoutExposingApiKey() throws Exception {
        when(openRouterClient.properties()).thenReturn(new OpenRouterProperties(
                FAKE_SECRET, "https://openrouter.ai/api/v1", "openrouter/free",
                Duration.ofSeconds(5), Duration.ofSeconds(30)));
        when(openRouterClient.sendChatCompletion(anyString()))
                .thenReturn(new OpenRouterResult("gen-1", "openrouter/free", "OK", "stop"));

        mockMvc.perform(get("/api/v1/maintenance/ai/config-status")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.configured").value(true))
                .andExpect(jsonPath("$.data.model").value("openrouter/free"))
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString(FAKE_SECRET))));

        mockMvc.perform(post("/api/v1/maintenance/ai/connectivity-test")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"prompt\":\"Ping\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.connected").value(true))
                .andExpect(jsonPath("$.data.reply").value("OK"))
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString(FAKE_SECRET))));
    }
}

