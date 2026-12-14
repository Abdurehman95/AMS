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
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import tools.jackson.databind.json.JsonMapper;

/**
 * Returns sanitized ProblemDetail JSON for 401 Unauthenticated responses.
 */
public class RestAuthenticationEntryPoint implements AuthenticationEntryPoint {

    private static final JsonMapper JSON_MAPPER = JsonMapper.builder().build();

    @Override
    public void commence(
            HttpServletRequest request,
            HttpServletResponse response,
            AuthenticationException authException) throws IOException {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("type", "about:blank");
        body.put("title", "Authentication required");
        body.put("status", HttpStatus.UNAUTHORIZED.value());
        body.put("detail", "Authentication is required to access this resource.");
        body.put("instance", request.getRequestURI());
        body.put("errorCode", ErrorCode.UNAUTHENTICATED.name());
        String correlationId = CorrelationIdHolder.getCurrentCorrelationId();
        if (correlationId != null) {
            body.put("correlationId", correlationId);
        }

        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write(JSON_MAPPER.writeValueAsString(body));
    }
}
