package com.asseterp.asset.integration;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@SpringBootTest(properties = {
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false"
})
@AutoConfigureMockMvc
@Testcontainers
class DisposalWorkflowIntegrationTest {

    private static final KeycloakRealmRoleConverter ROLE_CONVERTER = new KeycloakRealmRoleConverter();

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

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
    void disposalWorkflowRequiresApprovalAndMarksAssetDisposed() throws Exception {
        MvcResult catRes = mockMvc.perform(post("/api/v1/asset-categories")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"DISP-CAT","name":"Disposal Category"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number categoryId = JsonPath.read(catRes.getResponse().getContentAsString(), "$.data.id");

        MvcResult recRes = mockMvc.perform(post("/api/v1/receiving-records")
                        .with(jwtFor("store-1", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receivingReference":"REC-DISP-1",
                                  "receivingType":"PURCHASE",
                                  "receivedDate":"2026-12-01",
                                  "items":[{"itemName":"Old Printer","quantity":1}]
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number itemId = JsonPath.read(recRes.getResponse().getContentAsString(), "$.data.items[0].id");

        mockMvc.perform(post("/api/v1/received-items/" + itemId + "/verification")
                        .with(jwtFor("store-1", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"VERIFIED","notes":"Checked"}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/received-items/" + itemId + "/qualification")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"outcome":"FIXED_ASSET","notes":"Qualified"}
                                """))
                .andExpect(status().isOk());

        MvcResult assetRes = mockMvc.perform(post("/api/v1/assets")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"receivedItemId":%d,"assetTag":"AST-DISP-1","name":"Old Printer","categoryId":%d}
                                """.formatted(itemId.longValue(), categoryId.longValue())))
                .andExpect(status().isCreated())
                .andReturn();
        Number assetId = JsonPath.read(assetRes.getResponse().getContentAsString(), "$.data.id");

        // Create disposal request as DRAFT, verify cannot complete before approval
        MvcResult dispRes = mockMvc.perform(post("/api/v1/disposals/requests")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assetId":%d,"reason":"Obsolete beyond repair","submitForApproval":false}
                                """.formatted(assetId.longValue())))
                .andExpect(status().isCreated())
                .andReturn();
        Number reqId = JsonPath.read(dispRes.getResponse().getContentAsString(), "$.data.id");

        mockMvc.perform(post("/api/v1/disposals/requests/" + reqId + "/complete")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"disposalMethod":"AUCTION","remarks":"Too early"}
                                """))
                .andExpect(status().isConflict());

        // Submit, approve by Authorized Manager, complete by Asset Officer
        mockMvc.perform(patch("/api/v1/disposals/requests/" + reqId + "/submit")
                        .with(jwtFor("officer-1", "ASSET_OFFICER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING_APPROVAL"));

        mockMvc.perform(patch("/api/v1/disposals/approvals/" + reqId + "/approve")
                        .with(jwtFor("manager-1", "AUTHORIZED_MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"notes":"Approved for auction"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        mockMvc.perform(post("/api/v1/disposals/requests/" + reqId + "/complete")
                        .with(jwtFor("officer-1", "ASSET_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"disposalMethod":"AUCTION","disposalValue":50.00,"remarks":"Sold at auction"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.disposalMethod").value("AUCTION"));

        // Asset status is DISPOSED and disposal history remains accessible
        mockMvc.perform(get("/api/v1/assets/" + assetId)
                        .with(jwtFor("auditor-1", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("DISPOSED"));

        mockMvc.perform(get("/api/v1/disposals/assets/" + assetId + "/history")
                        .with(jwtFor("auditor-1", "AUDITOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].status").value("COMPLETED"));
    }
}

