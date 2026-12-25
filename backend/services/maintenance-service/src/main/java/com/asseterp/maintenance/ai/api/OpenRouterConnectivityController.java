package com.asseterp.maintenance.ai.api;

import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.maintenance.ai.OpenRouterClient;
import com.asseterp.maintenance.ai.OpenRouterDtos.OpenRouterResult;
import jakarta.validation.constraints.Size;
import org.springframework.context.annotation.Profile;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authenticated development-only connectivity test endpoint for verifying OpenRouter
 * configuration and credentials. Disabled under the `prod` profile and never exposes
 * API keys or sensitive headers.
 */
@RestController
@Profile("!prod")
@RequestMapping("/api/v1/maintenance/ai")
public class OpenRouterConnectivityController {

    private static final String DEFAULT_TEST_PROMPT =
            "Connectivity test: reply with a brief confirmation stating OK.";

    private final OpenRouterClient openRouterClient;

    public OpenRouterConnectivityController(OpenRouterClient openRouterClient) {
        this.openRouterClient = openRouterClient;
    }

    @GetMapping("/config-status")
    @PreAuthorize("hasRole('SYSTEM_ADMIN')")
    public ApiResponse<ConfigStatusResponse> getConfigStatus() {
        var props = openRouterClient.properties();
        return ApiResponse.ok(
                new ConfigStatusResponse(props.isConfigured(), props.baseUrl(), props.model()),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/connectivity-test")
    @PreAuthorize("hasRole('SYSTEM_ADMIN')")
    public ApiResponse<ConnectivityTestResponse> testConnectivity(
            @RequestBody(required = false) ConnectivityTestRequest request) {
        String prompt = (request != null && request.prompt() != null && !request.prompt().isBlank())
                ? request.prompt().trim()
                : DEFAULT_TEST_PROMPT;
        OpenRouterResult result = openRouterClient.sendChatCompletion(prompt);
        return ApiResponse.ok(
                "OpenRouter connectivity test succeeded",
                new ConnectivityTestResponse(
                        true,
                        result.model(),
                        result.responseId(),
                        result.content(),
                        result.finishReason()),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    public record ConnectivityTestRequest(@Size(max = 500) String prompt) {
    }

    public record ConfigStatusResponse(
            boolean configured,
            String baseUrl,
            String model
    ) {
    }

    public record ConnectivityTestResponse(
            boolean connected,
            String model,
            String responseId,
            String reply,
            String finishReason
    ) {
    }
}

