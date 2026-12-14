package com.asseterp.maintenance.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.maintenance.integration.AssetServiceClient;
import com.sun.net.httpserver.HttpServer;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.client.RestClient;

class AssetServiceClientHttpIntegrationTest {

    private HttpServer server;
    private AssetServiceClient client;
    private final AtomicReference<String> receivedAuth = new AtomicReference<>();
    private final AtomicReference<String> receivedCorrelation = new AtomicReference<>();

    @BeforeEach
    void setup() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/internal/v1/assets/10/eligibility", exchange -> {
            receivedAuth.set(exchange.getRequestHeaders().getFirst("Authorization"));
            receivedCorrelation.set(exchange.getRequestHeaders().getFirst("X-Correlation-ID"));
            byte[] json = """
                    {"assetId":10,"assetTag":"AST-10","name":"Generator","status":"ASSIGNED","condition":"GOOD","eligible":true,"reason":"OK","currentDepartmentId":1,"currentDepartmentCode":"OPS","currentCustodianSubjectId":"cust-1"}
                    """.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, json.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(json);
            }
        });
        server.createContext("/internal/v1/assets/999/eligibility", exchange -> {
            exchange.sendResponseHeaders(404, -1);
        });
        server.start();

        client = new AssetServiceClient(
                RestClient.builder(),
                "http://127.0.0.1:" + server.getAddress().getPort());

        Jwt jwt = Jwt.withTokenValue("svc-bearer-123")
                .header("alg", "RS256")
                .subject("cust-1")
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .claim("realm_access", Map.of("roles", List.of("DEPARTMENT_CUSTODIAN")))
                .build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt));
        MDC.put(CorrelationIdHolder.MDC_KEY, "mnt-corr-1");
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
        MDC.clear();
        if (server != null) {
            server.stop(0);
        }
    }

    @Test
    void propagatesBearerTokenAndCorrelationIdOverHttp() {
        var response = client.checkMaintenanceEligibility(10L);
        assertThat(response.eligible()).isTrue();
        assertThat(response.assetTag()).isEqualTo("AST-10");
        assertThat(receivedAuth.get()).isEqualTo("Bearer svc-bearer-123");
        assertThat(receivedCorrelation.get()).isEqualTo("mnt-corr-1");
    }

    @Test
    void translates404AndDownstreamUnavailabilityCleanly() {
        assertThatThrownBy(() -> client.checkMaintenanceEligibility(999L))
                .isInstanceOf(ResourceNotFoundException.class);

        server.stop(0);
        assertThatThrownBy(() -> client.checkMaintenanceEligibility(10L))
                .isInstanceOf(BusinessRuleException.class);
    }
}

