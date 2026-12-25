package com.asseterp.maintenance.ai;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

/**
 * Minimal DTOs for OpenRouter POST /chat/completions.
 */
public final class OpenRouterDtos {

    private OpenRouterDtos() {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ChatMessage(String role, String content) {
    }

    public record ReasoningConfig(String effort) {
    }

    public record ChatCompletionRequest(
            String model,
            List<ChatMessage> messages,
            ReasoningConfig reasoning,
            @JsonProperty("max_tokens") Integer maxTokens
    ) {
        public ChatCompletionRequest(String model, List<ChatMessage> messages) {
            this(model, messages, new ReasoningConfig("none"), 450);
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ChatCompletionChoice(
            Integer index,
            ChatMessage message,
            @JsonProperty("finish_reason") String finishReason
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ChatCompletionResponse(
            String id,
            String model,
            List<ChatCompletionChoice> choices
    ) {
    }

    public record OpenRouterResult(
            String responseId,
            String model,
            String content,
            String finishReason
    ) {
    }
}

