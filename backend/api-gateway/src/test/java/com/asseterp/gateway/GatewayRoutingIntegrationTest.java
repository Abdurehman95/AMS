package com.asseterp.gateway;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.sun.net.httpserver.HttpServer;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webtestclient.autoconfigure.AutoConfigureWebTestClient;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.ReactiveJwtDecoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.reactive.server.WebTestClient;
import reactor.core.publisher.Mono;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "eureka.client.enabled=false",
                "spring.cloud.discovery.enabled=false"
        })
@AutoConfigureWebTestClient
class GatewayRoutingIntegrationTest {

    private static HttpServer downstreamStub;
    private static final AtomicReference<String> CAPTURED_AUTH = new AtomicReference<>();
    private static final AtomicReference<String> CAPTURED_CORR = new AtomicReference<>();
    private static final AtomicReference<String> CAPTURED_COOKIE = new AtomicReference<>();
    private static final AtomicReference<String> CAPTURED_USER_ROLES = new AtomicReference<>();
    private static final AtomicReference<String> CAPTURED_INTERNAL_SVC = new AtomicReference<>();
    private static final AtomicReference<String> CAPTURED_AUDIT_TOKEN = new AtomicReference<>();

    @Autowired
    private WebTestClient webTestClient;

    @MockitoBean
    private ReactiveJwtDecoder reactiveJwtDecoder;

    @BeforeAll
    static void startStub() throws Exception {
        downstreamStub = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        downstreamStub.createContext("/api/v1/assets", exchange -> {
            CAPTURED_AUTH.set(exchange.getRequestHeaders().getFirst("Authorization"));
            CAPTURED_CORR.set(exchange.getRequestHeaders().getFirst("X-Correlation-ID"));
            CAPTURED_COOKIE.set(exchange.getRequestHeaders().getFirst("Cookie"));
            CAPTURED_USER_ROLES.set(exchange.getRequestHeaders().getFirst("X-User-Roles"));
            CAPTURED_INTERNAL_SVC.set(exchange.getRequestHeaders().getFirst("X-Internal-Service"));
            CAPTURED_AUDIT_TOKEN.set(exchange.getRequestHeaders().getFirst("X-Assetra-Internal-Audit-Token"));
            byte[] resp = "{\"success\":true,\"data\":[]}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, resp.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(resp);
            }
        });
        downstreamStub.start();
    }

    @AfterAll
    static void stopStub() {
        if (downstreamStub != null) {
            downstreamStub.stop(0);
        }
    }

    @DynamicPropertySource
    static void routeProperties(DynamicPropertyRegistry registry) {
        String baseUrl = "http://127.0.0.1:" + downstreamStub.getAddress().getPort();
        registry.add("spring.cloud.gateway.server.webflux.routes[0].id", () -> "asset-service-core");
        registry.add("spring.cloud.gateway.server.webflux.routes[0].uri", () -> baseUrl);
        registry.add("spring.cloud.gateway.server.webflux.routes[0].predicates[0]", () -> "Path=/api/v1/assets/**");
    }

    @Test
    void routesAuthenticatedRequestAndPropagatesJwtAndCorrelationIdWhileStrippingCookie() {
        Jwt jwt = Jwt.withTokenValue("valid-jwt-token")
                .header("alg", "RS256")
                .subject("officer-1")
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .claim("realm_access", Map.of("roles", List.of("ASSET_OFFICER")))
                .build();
        when(reactiveJwtDecoder.decode("valid-jwt-token")).thenReturn(Mono.just(jwt));

        webTestClient.get()
                .uri("/api/v1/assets")
                .header("Authorization", "Bearer valid-jwt-token")
                .header("X-Correlation-ID", "gw-e2e-99")
                .header("Cookie", "JSESSIONID=should-not-forward")
                .header("X-User-Roles", "SYSTEM_ADMIN")
                .header("X-Internal-Service", "true")
                .header("X-Assetra-Internal-Audit-Token", "spoofed-token")
                .exchange()
                .expectStatus().isOk()
                .expectHeader().valueEquals("X-Correlation-ID", "gw-e2e-99")
                .expectBody()
                .jsonPath("$.success").isEqualTo(true);

        assertThat(CAPTURED_AUTH.get()).isEqualTo("Bearer valid-jwt-token");
        assertThat(CAPTURED_CORR.get()).isEqualTo("gw-e2e-99");
        assertThat(CAPTURED_COOKIE.get()).isNull();
        assertThat(CAPTURED_USER_ROLES.get()).isNull();
        assertThat(CAPTURED_INTERNAL_SVC.get()).isNull();
        assertThat(CAPTURED_AUDIT_TOKEN.get()).isNull();
    }

    @Test
    void internalAuditEndpointsAreNotExposedThroughGatewayEvenWithToken() {
        webTestClient.post()
                .uri("/internal/v1/audit/events")
                .header("X-Assetra-Internal-Audit-Token", "any-token")
                .exchange()
                .expectStatus().isUnauthorized();
    }
}

