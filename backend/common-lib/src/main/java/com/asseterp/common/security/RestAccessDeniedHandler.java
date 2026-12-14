package com.asseterp.common.security;

import com.asseterp.common.error.ErrorCode;
import com.asseterp.common.logging.CorrelationIdHolder;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.web.access.AccessDeniedHandler;
import tools.jackson.databind.json.JsonMapper;

/**
 * Returns sanitized ProblemDetail JSON for 403 Access Denied responses.
 */
public class RestAccessDeniedHandler implements AccessDeniedHandler {

    private static final JsonMapper JSON_MAPPER = JsonMapper.builder().build();

    @Override
    public void handle(
            HttpServletRequest request,
            HttpServletResponse response,
            AccessDeniedException accessDeniedException) throws IOException {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("type", "about:blank");
        body.put("title", "Access denied");
        body.put("status", HttpStatus.FORBIDDEN.value());
        body.put("detail", "You do not have permission to perform this operation.");
        body.put("instance", request.getRequestURI());
        body.put("errorCode", ErrorCode.ACCESS_DENIED.name());
        String correlationId = CorrelationIdHolder.getCurrentCorrelationId();
        if (correlationId != null) {
            body.put("correlationId", correlationId);
        }

        response.setStatus(HttpStatus.FORBIDDEN.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write(JSON_MAPPER.writeValueAsString(body));
    }
}
