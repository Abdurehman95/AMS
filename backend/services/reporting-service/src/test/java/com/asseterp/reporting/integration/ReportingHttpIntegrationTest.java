package com.asseterp.reporting.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.sun.net.httpserver.HttpServer;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.client.RestClient;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@SpringBootTest(properties = {
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false"
})
@AutoConfigureMockMvc
@Testcontainers
class ReportingHttpIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @Test
    void exposesOpenApiDocsAndTranslatesDownstream404And503Cleanly() throws Exception {
        mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.openapi").exists())
                .andExpect(jsonPath("$.paths['/api/v1/reports/assets/inventory']").exists());

        HttpServer stub = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        stub.createContext("/internal/v1/assets/1/summary", ex -> {
            byte[] json = "{\"assetId\":1,\"assetTag\":\"AST-1\"}".getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(200, json.length);
            try (OutputStream os = ex.getResponseBody()) {
                os.write(json);
            }
        });
        stub.createContext("/internal/v1/assets/999/summary", ex -> ex.sendResponseHeaders(404, -1));
        stub.start();
        try {
            String url = "http://127.0.0.1:" + stub.getAddress().getPort();
            ReportingIntegrationClient client = new ReportingIntegrationClient(RestClient.builder(), url, url);

            assertThat(client.fetchAssetSummary(1L)).containsEntry("assetTag", "AST-1");
            assertThatThrownBy(() -> client.fetchAssetSummary(999L))
                    .isInstanceOf(ResourceNotFoundException.class);
        } finally {
            stub.stop(0);
        }

        ReportingIntegrationClient downClient = new ReportingIntegrationClient(
                RestClient.builder(), "http://127.0.0.1:1", "http://127.0.0.1:1");
        assertThatThrownBy(() -> downClient.fetchAssetSummary(1L))
                .isInstanceOf(BusinessRuleException.class);
    }
}

