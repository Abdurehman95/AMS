package com.asseterp.maintenance.ai.config;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Configuration properties for OpenRouter API connectivity.
 * Values are populated strictly from environment variables / external configuration.
 */
@ConfigurationProperties(prefix = "asseterp.ai.openrouter")
public record OpenRouterProperties(
        String apiKey,
        String baseUrl,
        String model,
        Duration connectTimeout,
        Duration readTimeout
) {
    public static final String DEFAULT_BASE_URL = "https://openrouter.ai/api/v1";
    public static final String DEFAULT_MODEL = "openrouter/free";
    public static final Duration DEFAULT_CONNECT_TIMEOUT = Duration.ofSeconds(5);
    public static final Duration DEFAULT_READ_TIMEOUT = Duration.ofSeconds(45);

    public OpenRouterProperties {
        baseUrl = (baseUrl == null || baseUrl.isBlank())
                ? DEFAULT_BASE_URL
                : trimTrailingSlash(baseUrl.trim());
        model = (model == null || model.isBlank()) ? DEFAULT_MODEL : model.trim();
        connectTimeout = (connectTimeout == null || connectTimeout.isNegative() || connectTimeout.isZero())
                ? DEFAULT_CONNECT_TIMEOUT
                : connectTimeout;
        readTimeout = (readTimeout == null || readTimeout.isNegative() || readTimeout.isZero())
                ? DEFAULT_READ_TIMEOUT
                : readTimeout;
        apiKey = apiKey == null ? "" : apiKey.trim();
    }

    public boolean isConfigured() {
        return apiKey != null && !apiKey.isBlank();
    }

    private static String trimTrailingSlash(String url) {
        String result = url;
        while (result.endsWith("/")) {
            result = result.substring(0, result.length() - 1);
        }
        return result;
    }

    @Override
    public String toString() {
        return "OpenRouterProperties[configured=" + isConfigured()
                + ", baseUrl=" + baseUrl
                + ", model=" + model
                + ", connectTimeout=" + connectTimeout
                + ", readTimeout=" + readTimeout + "]";
    }
}

