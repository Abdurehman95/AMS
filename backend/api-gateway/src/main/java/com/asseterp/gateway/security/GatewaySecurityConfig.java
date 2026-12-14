package com.asseterp.gateway.security;

import com.asseterp.common.error.ErrorCode;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.security.KeycloakRealmRoleConverter;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.reactive.EnableWebFluxSecurity;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.oauth2.server.resource.authentication.ReactiveJwtAuthenticationConverterAdapter;
import org.springframework.security.web.server.SecurityWebFilterChain;
import org.springframework.security.web.server.ServerAuthenticationEntryPoint;
import org.springframework.security.web.server.authorization.ServerAccessDeniedHandler;
import reactor.core.publisher.Mono;
import tools.jackson.databind.json.JsonMapper;

@Configuration
@EnableWebFluxSecurity
public class GatewaySecurityConfig {

    private static final JsonMapper JSON_MAPPER = JsonMapper.builder().build();

    @Bean
    SecurityWebFilterChain springSecurityFilterChain(ServerHttpSecurity http) {
        return http
                .csrf(ServerHttpSecurity.CsrfSpec::disable)
                .authorizeExchange(exchanges -> exchanges
                        .pathMatchers("/actuator/health", "/actuator/health/**").permitAll()
                        .pathMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
                        .pathMatchers("/api/v1/**").authenticated()
                        .anyExchange().authenticated())
                .oauth2ResourceServer(oauth -> oauth
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(
                                new ReactiveJwtAuthenticationConverterAdapter(new KeycloakRealmRoleConverter())))
                        .authenticationEntryPoint(unauthorizedEntryPoint()))
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint(unauthorizedEntryPoint())
                        .accessDeniedHandler(accessDeniedHandler()))
                .build();
    }

    private ServerAuthenticationEntryPoint unauthorizedEntryPoint() {
        return (exchange, ex) -> writeProblem(
                exchange,
                HttpStatus.UNAUTHORIZED,
                "Authentication required",
                "Authentication is required to access this resource.",
                ErrorCode.UNAUTHENTICATED);
    }

    private ServerAccessDeniedHandler accessDeniedHandler() {
        return (exchange, ex) -> writeProblem(
                exchange,
                HttpStatus.FORBIDDEN,
                "Access denied",
                "You do not have permission to perform this operation.",
                ErrorCode.ACCESS_DENIED);
    }

    private Mono<Void> writeProblem(
            org.springframework.web.server.ServerWebExchange exchange,
            HttpStatus status,
            String title,
            String detail,
            ErrorCode errorCode) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("type", "about:blank");
        body.put("title", title);
        body.put("status", status.value());
        body.put("detail", detail);
        body.put("instance", exchange.getRequest().getURI().getPath());
        body.put("errorCode", errorCode.name());
        String correlationId = exchange.getRequest().getHeaders().getFirst(CorrelationIdHolder.HEADER_NAME);
        if (correlationId != null && !correlationId.isBlank()) {
            body.put("correlationId", correlationId);
        }

        byte[] bytes = JSON_MAPPER.writeValueAsString(body).getBytes(StandardCharsets.UTF_8);
        exchange.getResponse().setStatusCode(status);
        exchange.getResponse().getHeaders().setContentType(MediaType.APPLICATION_PROBLEM_JSON);
        DataBuffer buffer = exchange.getResponse().bufferFactory().wrap(bytes);
        return exchange.getResponse().writeWith(Mono.just(buffer));
    }
}
