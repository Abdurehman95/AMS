package com.asseterp.gateway;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webtestclient.autoconfigure.AutoConfigureWebTestClient;
import org.springframework.security.oauth2.jwt.ReactiveJwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.reactive.server.WebTestClient;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "eureka.client.enabled=false",
                "spring.cloud.discovery.enabled=false"
        })
@AutoConfigureWebTestClient
class GatewaySecurityTest {

    @Autowired
    private WebTestClient webTestClient;

    @MockitoBean
    private ReactiveJwtDecoder reactiveJwtDecoder;

    @Test
    void healthEndpointIsPermittedWithoutToken() {
        webTestClient.get()
                .uri("/actuator/health")
                .exchange()
                .expectStatus().isOk()
                .expectHeader().exists("X-Correlation-ID");
    }

    @Test
    void protectedApiReturnsUnauthorizedProblemDetailWithoutToken() {
        webTestClient.get()
                .uri("/api/v1/assets")
                .header("X-Correlation-ID", "gw-test-1")
                .exchange()
                .expectStatus().isUnauthorized()
                .expectHeader().valueEquals("X-Correlation-ID", "gw-test-1")
                .expectBody()
                .jsonPath("$.errorCode").isEqualTo("UNAUTHENTICATED")
                .jsonPath("$.correlationId").isEqualTo("gw-test-1");
    }

    @Test
    void publicStatisticsGetBypassesAuthWhilePostRemainsProtected() {
        webTestClient.get()
                .uri("/api/v1/public/statistics")
                .exchange()
                .expectStatus().value(status -> org.assertj.core.api.Assertions.assertThat(status).isNotEqualTo(401));

        webTestClient.post()
                .uri("/api/v1/public/statistics")
                .exchange()
                .expectStatus().isUnauthorized();
    }
}

