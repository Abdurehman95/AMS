package com.asseterp.maintenance.unit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.maintenance.ai.OpenRouterClient;
import com.asseterp.maintenance.ai.OpenRouterDtos.OpenRouterResult;
import com.asseterp.maintenance.ai.config.OpenRouterProperties;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

class OpenRouterClientTest {

    private static final String FAKE_KEY = "sk-or-v1-test-secret-key-do-not-leak";
    private static final String BASE_URL = "https://openrouter.ai/api/v1";
    private static final String MODEL = "openrouter/free";

    private OpenRouterProperties defaultProps() {
        return new OpenRouterProperties(
                FAKE_KEY, BASE_URL, MODEL, Duration.ofSeconds(5), Duration.ofSeconds(30));
    }

    private static OpenRouterClient createClient(
            OpenRouterProperties props,
            RestClient.Builder builder) {
        return new OpenRouterClient(builder.build(), props);
    }

    @Test
    void sendsChatCompletionWithConfiguredModelAndBearerAuth() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        OpenRouterClient client = createClient(defaultProps(), builder);

        server.expect(requestTo(BASE_URL + "/chat/completions"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer " + FAKE_KEY))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.model").value(MODEL))
                .andExpect(jsonPath("$.reasoning.effort").value("none"))
                .andExpect(jsonPath("$.max_tokens").value(450))
                .andExpect(jsonPath("$.messages[0].role").value("user"))
                .andExpect(jsonPath("$.messages[0].content").value("Ping"))
                .andRespond(withSuccess("""
                        {
                          "id": "gen-test-123",
                          "model": "openrouter/free",
                          "choices": [
                            {
                              "index": 0,
                              "message": { "role": "assistant", "content": "OK" },
                              "finish_reason": "stop"
                            }
                          ]
                        }
                        """, MediaType.APPLICATION_JSON));

        OpenRouterResult result = client.sendChatCompletion("Ping");

        server.verify();
        assertThat(result.responseId()).isEqualTo("gen-test-123");
        assertThat(result.model()).isEqualTo(MODEL);
        assertThat(result.content()).isEqualTo("OK");
        assertThat(result.finishReason()).isEqualTo("stop");
    }

    @Test
    void rejectsRequestsWhenApiKeyIsMissing() {
        OpenRouterProperties unconfigured = new OpenRouterProperties(
                "", BASE_URL, MODEL, Duration.ofSeconds(5), Duration.ofSeconds(30));
        OpenRouterClient client = new OpenRouterClient(RestClient.builder().build(), unconfigured);

        assertThat(client.isConfigured()).isFalse();
        assertThatThrownBy(() -> client.sendChatCompletion("Hello"))
                .isInstanceOf(BusinessRuleException.class)
                .satisfies(ex -> {
                    BusinessRuleException bre = (BusinessRuleException) ex;
                    assertThat(bre.getErrorCode()).isEqualTo("AI_PROVIDER_NOT_CONFIGURED");
                    assertThat(bre.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                });
    }

    @Test
    void mapsUnauthorizedErrorWithoutLeakingApiKey() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        OpenRouterClient client = createClient(defaultProps(), builder);

        server.expect(requestTo(BASE_URL + "/chat/completions"))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"error\":{\"message\":\"Invalid key " + FAKE_KEY + "\"}}"));

        assertThatThrownBy(() -> client.sendChatCompletion("Hello"))
                .isInstanceOf(BusinessRuleException.class)
                .satisfies(ex -> {
                    BusinessRuleException bre = (BusinessRuleException) ex;
                    assertThat(bre.getErrorCode()).isEqualTo("AI_PROVIDER_AUTH_FAILED");
                    assertThat(bre.getStatus()).isEqualTo(HttpStatus.BAD_GATEWAY);
                    assertThat(bre.getMessage()).doesNotContain(FAKE_KEY);
                });
    }

    @Test
    void mapsPaymentRequiredToCreditsExhausted() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        OpenRouterClient client = createClient(defaultProps(), builder);

        server.expect(requestTo(BASE_URL + "/chat/completions"))
                .andRespond(withStatus(HttpStatus.PAYMENT_REQUIRED)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"error\":{\"message\":\"Insufficient credits\"}}"));

        assertThatThrownBy(() -> client.sendChatCompletion("Hello"))
                .isInstanceOf(BusinessRuleException.class)
                .satisfies(ex -> assertThat(((BusinessRuleException) ex).getErrorCode())
                        .isEqualTo("AI_PROVIDER_CREDITS_EXHAUSTED"));
    }

    @Test
    void mapsRateLimitTo429() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        OpenRouterClient client = createClient(defaultProps(), builder);

        server.expect(requestTo(BASE_URL + "/chat/completions"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"error\":{\"message\":\"Rate limit exceeded\"}}"));

        assertThatThrownBy(() -> client.sendChatCompletion("Hello"))
                .isInstanceOf(BusinessRuleException.class)
                .satisfies(ex -> {
                    BusinessRuleException bre = (BusinessRuleException) ex;
                    assertThat(bre.getErrorCode()).isEqualTo("AI_PROVIDER_RATE_LIMITED");
                    assertThat(bre.getStatus()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
                });
    }

    @Test
    void mapsModelUnavailableTo502() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        OpenRouterClient client = createClient(defaultProps(), builder);

        server.expect(requestTo(BASE_URL + "/chat/completions"))
                .andRespond(withStatus(HttpStatus.NOT_FOUND)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"error\":{\"message\":\"No endpoints found for model\"}}"));

        assertThatThrownBy(() -> client.sendChatCompletion("Hello"))
                .isInstanceOf(BusinessRuleException.class)
                .satisfies(ex -> assertThat(((BusinessRuleException) ex).getErrorCode())
                        .isEqualTo("AI_MODEL_UNAVAILABLE"));
    }

    @Test
    void mapsTimeoutAndNetworkFailuresSafely() {
        RestClient.Builder timeoutBuilder = RestClient.builder();
        MockRestServiceServer timeoutServer = MockRestServiceServer.bindTo(timeoutBuilder).build();
        OpenRouterClient timeoutClient = createClient(defaultProps(), timeoutBuilder);

        timeoutServer.expect(requestTo(BASE_URL + "/chat/completions"))
                .andRespond(req -> {
                    throw new ResourceAccessException("timed out", new HttpTimeoutException("request timed out"));
                });

        assertThatThrownBy(() -> timeoutClient.sendChatCompletion("Hello"))
                .isInstanceOf(BusinessRuleException.class)
                .satisfies(ex -> {
                    BusinessRuleException bre = (BusinessRuleException) ex;
                    assertThat(bre.getErrorCode()).isEqualTo("AI_PROVIDER_TIMEOUT");
                    assertThat(bre.getStatus()).isEqualTo(HttpStatus.GATEWAY_TIMEOUT);
                });

        RestClient.Builder networkBuilder = RestClient.builder();
        MockRestServiceServer networkServer = MockRestServiceServer.bindTo(networkBuilder).build();
        OpenRouterClient networkClient = createClient(defaultProps(), networkBuilder);

        networkServer.expect(requestTo(BASE_URL + "/chat/completions"))
                .andRespond(req -> {
                    throw new ResourceAccessException("connection refused");
                });

        assertThatThrownBy(() -> networkClient.sendChatCompletion("Hello"))
                .isInstanceOf(BusinessRuleException.class)
                .satisfies(ex -> {
                    BusinessRuleException bre = (BusinessRuleException) ex;
                    assertThat(bre.getErrorCode()).isEqualTo("AI_PROVIDER_NETWORK_ERROR");
                    assertThat(bre.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                });
    }

    @Test
    void mapsEmptyChoicesToInvalidResponse() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        OpenRouterClient client = createClient(defaultProps(), builder);

        server.expect(requestTo(BASE_URL + "/chat/completions"))
                .andRespond(withSuccess("{\"id\":\"gen-empty\",\"choices\":[]}", MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> client.sendChatCompletion("Hello"))
                .isInstanceOf(BusinessRuleException.class)
                .satisfies(ex -> assertThat(((BusinessRuleException) ex).getErrorCode())
                        .isEqualTo("AI_PROVIDER_INVALID_RESPONSE"));
    }

    @Test
    void propertiesToStringNeverExposesApiKey() {
        assertThat(defaultProps().toString()).doesNotContain(FAKE_KEY);
        assertThat(defaultProps().toString()).contains("configured=true");
    }

    @Test
    void parsesReasoningModelPayloadWithLeadingKeepAliveWhitespaceAndExtraFields() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        OpenRouterClient client = createClient(defaultProps(), builder);

        String realLikeBody = "\n         \n         \n" + """
                {
                  "id": "gen-reason-1",
                  "object": "chat.completion",
                  "model": "nvidia/nemotron-3.5-super-vl:free",
                  "provider": "Nvidia",
                  "choices": [
                    {
                      "index": 0,
                      "logprobs": null,
                      "finish_reason": "stop",
                      "message": {
                        "role": "assistant",
                        "content": "{\\"content\\":\\"Try reconnecting.\\",\\"steps\\":[\\"Toggle Wi-Fi\\"],\\"followUpPrompt\\":\\"Fixed?\\",\\"showResolutionActions\\":true}",
                        "refusal": null,
                        "reasoning": "Thinking step by step...",
                        "reasoning_details": [{"type":"reasoning.text","text":"Thinking...","index":0}]
                      }
                    }
                  ]
                }
                """;

        server.expect(requestTo(BASE_URL + "/chat/completions"))
                .andRespond(withSuccess(realLikeBody, MediaType.APPLICATION_JSON));

        OpenRouterResult result = client.sendChatCompletion("My laptop cannot connect to Wi-Fi.");

        server.verify();
        assertThat(result.model()).isEqualTo("nvidia/nemotron-3.5-super-vl:free");
        assertThat(result.content()).contains("Try reconnecting.");
    }
}

