package com.asseterp.gateway.filters;

import com.asseterp.common.logging.CorrelationIdHolder;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebFilter;
import org.springframework.web.server.WebFilterChain;
import reactor.core.publisher.Mono;

/**
 * Ensures every Gateway request (including security rejections and actuator calls)
 * and proxied downstream request carries a validated X-Correlation-ID header.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CorrelationIdGatewayFilter implements WebFilter {

    private static final Pattern SAFE_CORRELATION_ID = Pattern.compile("^[A-Za-z0-9._-]{1,64}$");

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, WebFilterChain chain) {
        String incoming = exchange.getRequest().getHeaders().getFirst(CorrelationIdHolder.HEADER_NAME);
        String correlationId = resolveCorrelationId(incoming);

        ServerHttpRequest mutatedRequest = exchange.getRequest()
                .mutate()
                .header(CorrelationIdHolder.HEADER_NAME, correlationId)
                .build();

        exchange.getResponse().getHeaders().set(CorrelationIdHolder.HEADER_NAME, correlationId);
        return chain.filter(exchange.mutate().request(mutatedRequest).build());
    }

    static String resolveCorrelationId(String candidate) {
        if (candidate != null) {
            String trimmed = candidate.trim();
            if (SAFE_CORRELATION_ID.matcher(trimmed).matches()) {
                return trimmed;
            }
        }
        return UUID.randomUUID().toString();
    }
}
