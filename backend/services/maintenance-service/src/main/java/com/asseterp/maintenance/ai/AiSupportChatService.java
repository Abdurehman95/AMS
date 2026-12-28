package com.asseterp.maintenance.ai;

import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.maintenance.ai.OpenRouterDtos.ChatMessage;
import com.asseterp.maintenance.ai.OpenRouterDtos.OpenRouterResult;
import com.asseterp.maintenance.integration.AssetServiceClient;
import com.asseterp.maintenance.integration.AssetServiceClient.AssetEligibilityResponse;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;

/**
 * Orchestrates live AI IT Support troubleshooting conversations for Department Custodians
 * via OpenRouter, grounded in real Asset Service hardware metadata.
 */
@Service
public class AiSupportChatService {

    private static final Logger log = LoggerFactory.getLogger(AiSupportChatService.class);
    private static final int MAX_HISTORY_TURNS = 12;

    private final OpenRouterClient openRouterClient;
    private final AssetServiceClient assetServiceClient;
    private final ObjectMapper objectMapper;

    @Autowired
    public AiSupportChatService(
            OpenRouterClient openRouterClient,
            AssetServiceClient assetServiceClient,
            ObjectMapper objectMapper) {
        this.openRouterClient = openRouterClient;
        this.assetServiceClient = assetServiceClient;
        this.objectMapper = objectMapper;
    }

    public AiSupportChatResponse chat(AiSupportChatRequest request, String actorSubjectId) {
        AssetEligibilityResponse asset = null;
        if (request.assetId() != null) {
            asset = assetServiceClient.checkMaintenanceEligibility(request.assetId());
            if (asset != null && (asset.currentCustodianSubjectId() == null
                    || !actorSubjectId.equals(asset.currentCustodianSubjectId()))) {
                throw new ForbiddenOperationException(
                        "ASSET_NOT_ASSIGNED_TO_CUSTODIAN",
                        "You can only request AI IT support for assets assigned to your custody.");
            }
        }

        List<ChatMessage> messages = new ArrayList<>();
        messages.add(new ChatMessage("system", buildSystemPrompt(asset)));

        if (request.history() != null && !request.history().isEmpty()) {
            int start = Math.max(0, request.history().size() - MAX_HISTORY_TURNS);
            for (int i = start; i < request.history().size(); i++) {
                ChatTurn turn = request.history().get(i);
                if (turn == null || turn.content() == null || turn.content().isBlank()) {
                    continue;
                }
                String role = turn.role() != null ? turn.role().trim().toLowerCase(Locale.ROOT) : "";
                if ("user".equals(role) || "assistant".equals(role)) {
                    messages.add(new ChatMessage(role, turn.content().trim()));
                }
            }
        }

        messages.add(new ChatMessage("user", request.message().trim()));

        OpenRouterResult result = openRouterClient.sendChatCompletion(messages);
        ParsedAssistantReply parsed = parseReply(result.content());

        return new AiSupportChatResponse(
                parsed.content(),
                parsed.steps(),
                parsed.followUpPrompt(),
                parsed.showResolutionActions(),
                result.model(),
                asset != null ? asset.assetTag() : null,
                asset != null ? asset.name() : null);
    }

    private String buildSystemPrompt(AssetEligibilityResponse asset) {
        StringBuilder sb = new StringBuilder();
        sb.append("You are the AI IT Support Assistant inside an enterprise IT Asset Management (ITAM) system. ");
        sb.append("Help the Department Custodian troubleshoot their IT hardware or software issue clearly, safely, and step by step. ");
        sb.append("Do not claim to have created tickets, changed database records, or accessed systems you cannot see. ");
        sb.append("If the problem may require hardware repair, replacement, or admin privileges, advise marking the issue as unresolved so they can submit a maintenance request. ");
        if (asset != null) {
            sb.append("\nAssigned device context:\n");
            sb.append("- Asset Tag: ").append(nullSafe(asset.assetTag())).append('\n');
            sb.append("- Device Name: ").append(nullSafe(asset.name())).append('\n');
            sb.append("- Status: ").append(nullSafe(asset.status())).append('\n');
            sb.append("- Condition: ").append(nullSafe(asset.condition())).append('\n');
            if (asset.currentDepartmentCode() != null && !asset.currentDepartmentCode().isBlank()) {
                sb.append("- Department: ").append(asset.currentDepartmentCode()).append('\n');
            }
        }
        sb.append("\nRespond ONLY with a single valid JSON object (no markdown fences, no extra commentary) using this exact shape:\n");
        sb.append("{\"content\":\"brief intro\",\"steps\":[\"step 1\",\"step 2\",\"step 3\"],\"followUpPrompt\":\"short question asking if it worked\",\"showResolutionActions\":true}");
        sb.append("\nFor casual thanks or confirmations where no troubleshooting is needed, return an empty steps array and set showResolutionActions to false.");
        return sb.toString();
    }

    private ParsedAssistantReply parseReply(String rawContent) {
        if (rawContent == null || rawContent.isBlank()) {
            return new ParsedAssistantReply(
                    "I received an empty reply. Please try describing your issue again.",
                    List.of(),
                    null,
                    false);
        }
        String candidate = extractJsonCandidate(rawContent.trim());
        if (candidate != null) {
            try {
                StructuredAiPayload payload = objectMapper.readValue(candidate, StructuredAiPayload.class);
                if (payload != null && payload.content() != null && !payload.content().isBlank()) {
                    List<String> cleanSteps = payload.steps() == null
                            ? List.of()
                            : payload.steps().stream()
                                    .filter(s -> s != null && !s.isBlank())
                                    .map(String::trim)
                                    .toList();
                    String followUp = (payload.followUpPrompt() != null && !payload.followUpPrompt().isBlank())
                            ? payload.followUpPrompt().trim()
                            : null;
                    boolean showActions = payload.showResolutionActions() != null
                            ? payload.showResolutionActions()
                            : !cleanSteps.isEmpty();
                    return new ParsedAssistantReply(payload.content().trim(), cleanSteps, followUp, showActions);
                }
            } catch (Exception ex) {
                log.debug("OpenRouter response was not strict JSON; returning plain AI text");
            }
        }
        // Fallback preserves the real AI model text verbatim when a free model skips JSON formatting.
        return new ParsedAssistantReply(rawContent.trim(), List.of(), null, true);
    }

    private static String extractJsonCandidate(String text) {
        if (text.startsWith("{") && text.endsWith("}")) {
            return text;
        }
        int firstBrace = text.indexOf('{');
        int lastBrace = text.lastIndexOf('}');
        if (firstBrace >= 0 && lastBrace > firstBrace) {
            return text.substring(firstBrace, lastBrace + 1);
        }
        return null;
    }

    private static String nullSafe(String value) {
        return (value == null || value.isBlank()) ? "Unknown" : value;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record StructuredAiPayload(
            String content,
            List<String> steps,
            String followUpPrompt,
            Boolean showResolutionActions
    ) {
    }

    private record ParsedAssistantReply(
            String content,
            List<String> steps,
            String followUpPrompt,
            boolean showResolutionActions
    ) {
    }

    public record ChatTurn(String role, String content) {
    }

    public record AiSupportChatRequest(
            Long assetId,
            String message,
            List<ChatTurn> history
    ) {
    }

    public record AiSupportChatResponse(
            String content,
            List<String> steps,
            String followUpPrompt,
            boolean showResolutionActions,
            String model,
            String assetTag,
            String assetName
    ) {
    }
}

