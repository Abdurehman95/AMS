package com.asseterp.maintenance.ai;

import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.maintenance.ai.OpenRouterDtos.ChatCompletionChoice;
import com.asseterp.maintenance.ai.OpenRouterDtos.ChatCompletionRequest;
import com.asseterp.maintenance.ai.OpenRouterDtos.ChatCompletionResponse;
import com.asseterp.maintenance.ai.OpenRouterDtos.ChatMessage;
import com.asseterp.maintenance.ai.OpenRouterDtos.OpenRouterResult;
import com.asseterp.maintenance.ai.config.OpenRouterProperties;
import java.net.SocketTimeoutException;
import java.net.http.HttpClient;
import java.net.http.HttpTimeoutException;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.TimeoutException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

/**
 * Reusable HTTP client for OpenRouter POST /chat/completions.
 * Uses Spring RestClient (matching the existing microservice architecture) with
 * dedicated connection and read timeouts. Never logs API keys or Authorization headers.
 */
@Component
public class OpenRouterClient {

    private static final Logger log = LoggerFactory.getLogger(OpenRouterClient.class);
    private static final String CHAT_COMPLETIONS_PATH = "/chat/completions";

    private final RestClient restClient;
    private final OpenRouterProperties properties;
    private final ObjectMapper objectMapper;

    @Autowired
    public OpenRouterClient(OpenRouterProperties properties) {
        this(buildRestClient(properties), properties, defaultObjectMapper());
    }

    public OpenRouterClient(RestClient restClient, OpenRouterProperties properties) {
        this(restClient, properties, defaultObjectMapper());
    }

    public OpenRouterClient(
            RestClient restClient,
            OpenRouterProperties properties,
            ObjectMapper objectMapper) {
        this.restClient = restClient;
        this.properties = properties;
        this.objectMapper = objectMapper;
    }

    private static ObjectMapper defaultObjectMapper() {
        return JsonMapper.builder()
                .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                .build();
    }

    public boolean isConfigured() {
        return properties.isConfigured();
    }

    public OpenRouterProperties properties() {
        return properties;
    }

    /**
     * Convenience helper for single-turn prompts using the configured model.
     */
    public OpenRouterResult sendChatCompletion(String userPrompt) {
        if (userPrompt == null || userPrompt.isBlank()) {
            throw new BusinessRuleException(
                    "AI_INVALID_REQUEST",
                    HttpStatus.BAD_REQUEST,
                    "Prompt message must not be empty.");
        }
        return sendChatCompletion(List.of(new ChatMessage("user", userPrompt.trim())));
    }

    /**
     * Sends a chat completion request to OpenRouter POST /chat/completions
     * using the configured model.
     */
    public OpenRouterResult sendChatCompletion(List<ChatMessage> messages) {
        if (!properties.isConfigured()) {
            throw new BusinessRuleException(
                    "AI_PROVIDER_NOT_CONFIGURED",
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "OpenRouter API key is not configured on the backend.");
        }
        if (messages == null || messages.isEmpty()) {
            throw new BusinessRuleException(
                    "AI_INVALID_REQUEST",
                    HttpStatus.BAD_REQUEST,
                    "At least one chat message is required.");
        }

        ChatCompletionRequest requestBody = new ChatCompletionRequest(properties.model(), messages);

        try {
            // Read raw body as String to safely handle OpenRouter keep-alive whitespace chunks
            // and deserialize with FAIL_ON_UNKNOWN_PROPERTIES disabled (e.g. reasoning_details).
            String rawBody = restClient.post()
                    .uri(properties.baseUrl() + CHAT_COMPLETIONS_PATH)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + properties.apiKey())
                    .body(requestBody)
                    .retrieve()
                    .body(String.class);

            if (rawBody == null || rawBody.isBlank()) {
                log.warn("OpenRouter returned blank response body model={}", properties.model());
                throw new BusinessRuleException(
                        "AI_PROVIDER_INVALID_RESPONSE",
                        HttpStatus.BAD_GATEWAY,
                        "The AI provider returned an empty response.");
            }
            ChatCompletionResponse response = objectMapper.readValue(
                    rawBody.trim(), ChatCompletionResponse.class);

            return extractResult(response);
        } catch (BusinessRuleException ex) {
            throw ex;
        } catch (HttpClientErrorException ex) {
            throw translateClientError(ex);
        } catch (HttpServerErrorException ex) {
            log.warn("OpenRouter returned server error status={} model={}",
                    ex.getStatusCode().value(), properties.model());
            throw new BusinessRuleException(
                    "AI_PROVIDER_UNAVAILABLE",
                    HttpStatus.BAD_GATEWAY,
                    "The AI provider is temporarily unavailable. Please try again later.");
        } catch (ResourceAccessException ex) {
            if (isTimeout(ex)) {
                log.warn("OpenRouter request timed out model={} readTimeout={}",
                        properties.model(), properties.readTimeout());
                throw new BusinessRuleException(
                        "AI_PROVIDER_TIMEOUT",
                        HttpStatus.GATEWAY_TIMEOUT,
                        "The AI provider request timed out. Please try again.");
            }
            log.warn("OpenRouter network error model={} errorType={}",
                    properties.model(), ex.getMostSpecificCause().getClass().getSimpleName());
            throw new BusinessRuleException(
                    "AI_PROVIDER_NETWORK_ERROR",
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Unable to reach the AI provider. Check network connectivity.");
        } catch (RestClientResponseException ex) {
            log.warn("OpenRouter unexpected HTTP error status={} model={}",
                    ex.getStatusCode().value(), properties.model());
            throw new BusinessRuleException(
                    "AI_PROVIDER_ERROR",
                    HttpStatus.BAD_GATEWAY,
                    "The AI provider returned an unexpected error response.");
        } catch (Exception ex) {
            log.warn("OpenRouter response processing failed model={} errorType={}",
                    properties.model(), ex.getClass().getSimpleName());
            throw new BusinessRuleException(
                    "AI_PROVIDER_INVALID_RESPONSE",
                    HttpStatus.BAD_GATEWAY,
                    "Received an invalid response from the AI provider.");
        }
    }

    private OpenRouterResult extractResult(ChatCompletionResponse response) {
        if (response == null || response.choices() == null || response.choices().isEmpty()) {
            log.warn("OpenRouter returned empty choices model={}", properties.model());
            throw new BusinessRuleException(
                    "AI_PROVIDER_INVALID_RESPONSE",
                    HttpStatus.BAD_GATEWAY,
                    "The AI provider returned an empty or invalid response.");
        }
        ChatCompletionChoice firstChoice = response.choices().get(0);
        if (firstChoice == null
                || firstChoice.message() == null
                || firstChoice.message().content() == null
                || firstChoice.message().content().isBlank()) {
            log.warn("OpenRouter choice missing message content model={}", properties.model());
            throw new BusinessRuleException(
                    "AI_PROVIDER_INVALID_RESPONSE",
                    HttpStatus.BAD_GATEWAY,
                    "The AI provider response did not include message content.");
        }
        return new OpenRouterResult(
                response.id(),
                response.model() != null ? response.model() : properties.model(),
                firstChoice.message().content(),
                firstChoice.finishReason());
    }

    private BusinessRuleException translateClientError(HttpClientErrorException ex) {
        int status = ex.getStatusCode().value();
        String bodyLower = ex.getResponseBodyAsString().toLowerCase(Locale.ROOT);
        log.warn("OpenRouter client error status={} model={}", status, properties.model());

        if (status == HttpStatus.UNAUTHORIZED.value()) {
            return new BusinessRuleException(
                    "AI_PROVIDER_AUTH_FAILED",
                    HttpStatus.BAD_GATEWAY,
                    "OpenRouter authentication failed. Verify the configured API key.");
        }
        if (status == HttpStatus.PAYMENT_REQUIRED.value()
                || bodyLower.contains("insufficient credits")
                || bodyLower.contains("insufficient_quota")) {
            return new BusinessRuleException(
                    "AI_PROVIDER_CREDITS_EXHAUSTED",
                    HttpStatus.BAD_GATEWAY,
                    "OpenRouter credits are insufficient or payment is required.");
        }
        if (status == HttpStatus.TOO_MANY_REQUESTS.value()) {
            return new BusinessRuleException(
                    "AI_PROVIDER_RATE_LIMITED",
                    HttpStatus.TOO_MANY_REQUESTS,
                    "OpenRouter rate limit exceeded. Please retry shortly.");
        }
        if (status == HttpStatus.NOT_FOUND.value()
                || bodyLower.contains("no endpoints found")
                || bodyLower.contains("model not found")
                || bodyLower.contains("not a valid model")) {
            return new BusinessRuleException(
                    "AI_MODEL_UNAVAILABLE",
                    HttpStatus.BAD_GATEWAY,
                    "The configured AI model is currently unavailable on OpenRouter.");
        }
        if (status == HttpStatus.FORBIDDEN.value()) {
            return new BusinessRuleException(
                    "AI_PROVIDER_ACCESS_DENIED",
                    HttpStatus.BAD_GATEWAY,
                    "OpenRouter denied access for the configured account or model.");
        }
        return new BusinessRuleException(
                "AI_PROVIDER_REQUEST_REJECTED",
                HttpStatus.BAD_GATEWAY,
                "OpenRouter rejected the request (status " + status + ").");
    }

    private static boolean isTimeout(Throwable ex) {
        Throwable cursor = ex;
        while (cursor != null) {
            if (cursor instanceof SocketTimeoutException
                    || cursor instanceof HttpTimeoutException
                    || cursor instanceof TimeoutException) {
                return true;
            }
            cursor = cursor.getCause();
        }
        return false;
    }

    private static RestClient buildRestClient(OpenRouterProperties properties) {
        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(properties.connectTimeout())
                .build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(properties.readTimeout());
        return RestClient.builder()
                .requestFactory(requestFactory)
                .build();
    }
}

