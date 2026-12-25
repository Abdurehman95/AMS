package com.asseterp.maintenance.ai.api;

import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.security.SecuritySubjectUtils;
import com.asseterp.maintenance.ai.AiSupportChatService;
import com.asseterp.maintenance.ai.AiSupportChatService.AiSupportChatRequest;
import com.asseterp.maintenance.ai.AiSupportChatService.AiSupportChatResponse;
import com.asseterp.maintenance.ai.AiSupportChatService.ChatTurn;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authenticated AI IT Support troubleshooting chat endpoint for Department Custodians.
 * Delegates exclusively to the configured OpenRouter model through OpenRouterClient.
 */
@RestController
@RequestMapping("/api/v1/maintenance/ai")
public class AiSupportChatController {

    private final AiSupportChatService chatService;

    public AiSupportChatController(AiSupportChatService chatService) {
        this.chatService = chatService;
    }

    @PostMapping("/chat")
    @PreAuthorize("hasRole('DEPARTMENT_CUSTODIAN')")
    public ApiResponse<AiSupportChatResponse> chat(
            @Valid @RequestBody ChatRequestPayload payload,
            Authentication authentication) {
        String subjectId = SecuritySubjectUtils.requireSubject(authentication);
        List<ChatTurn> history = payload.history() == null
                ? List.of()
                : payload.history().stream()
                        .map(t -> new ChatTurn(t.role(), t.content()))
                        .toList();
        AiSupportChatResponse response = chatService.chat(
                new AiSupportChatRequest(payload.assetId(), payload.message(), history),
                subjectId);
        return ApiResponse.ok(response, CorrelationIdHolder.getCurrentCorrelationId());
    }

    public record ChatTurnPayload(
            @NotBlank @Size(max = 20) String role,
            @NotBlank @Size(max = 4000) String content
    ) {
    }

    public record ChatRequestPayload(
            Long assetId,
            @NotBlank @Size(max = 2000) String message,
            @Size(max = 30) List<@Valid ChatTurnPayload> history
    ) {
    }
}

