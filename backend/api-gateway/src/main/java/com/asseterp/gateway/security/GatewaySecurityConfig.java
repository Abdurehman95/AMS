package com.asseterp.gateway.security;

import com.asseterp.common.error.ErrorCode;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.security.AssetraJwtValidators;
import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.asseterp.common.security.PrometheusScrapeAuthorization;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.config.annotation.web.reactive.EnableWebFluxSecurity;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.oauth2.jwt.NimbusReactiveJwtDecoder;
import org.springframework.security.oauth2.jwt.ReactiveJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.ReactiveJwtAuthenticationConverterAdapter;
import org.springframework.security.web.server.SecurityWebFilterChain;
import org.springframework.security.web.server.ServerAuthenticationEntryPoint;
import org.springframework.security.web.server.authorization.ServerAccessDeniedHandler;
import org.springframework.security.web.server.header.ReferrerPolicyServerHttpHeadersWriter.ReferrerPolicy;
import org.springframework.security.web.server.header.XFrameOptionsServerHttpHeadersWriter.Mode;
import org.springframework.security.web.server.util.matcher.ServerWebExchangeMatchers;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.reactive.CorsConfigurationSource;
import org.springframework.web.cors.reactive.UrlBasedCorsConfigurationSource;
import reactor.core.publisher.Mono;
import tools.jackson.databind.json.JsonMapper;

@Configuration
@EnableWebFluxSecurity
public class GatewaySecurityConfig {

    private static final JsonMapper JSON_MAPPER = JsonMapper.builder().build();

    @Bean
    @Order(1)
    SecurityWebFilterChain prometheusSecurityFilterChain(
            ServerHttpSecurity http,
            @Value("${asseterp.monitoring.prometheus-token:}") String scrapeToken,
            @Value("${asseterp.monitoring.require-scrape-token:false}") boolean requireToken) {
        return http
                .securityMatcher(ServerWebExchangeMatchers.pathMatchers("/actuator/prometheus"))
                .csrf(ServerHttpSecurity.CsrfSpec::disable)
                .authorizeExchange(exchanges -> exchanges
                        .anyExchange().access((authentication, context) -> {
                            var request = context.getExchange().getRequest();
                            String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
                            InetSocketAddress remote = request.getRemoteAddress();
                            String remoteIp = remote != null && remote.getAddress() != null
                                    ? remote.getAddress().getHostAddress()
                                    : null;
                            boolean allowed = PrometheusScrapeAuthorization.isAuthorized(
                                    authHeader, remoteIp, scrapeToken, requireToken);
                            return Mono.just(new AuthorizationDecision(allowed));
                        }))
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint(unauthorizedEntryPoint())
                        .accessDeniedHandler((exchange, ex) -> writeProblem(
                                exchange,
                                HttpStatus.UNAUTHORIZED,
                                "Authentication required",
                                "Valid Prometheus scrape credentials are required.",
                                ErrorCode.UNAUTHENTICATED)))
                .build();
    }

    @Bean
    @Order(2)
    SecurityWebFilterChain springSecurityFilterChain(
            ServerHttpSecurity http,
            CorsConfigurationSource corsConfigurationSource,
            @Value("${asseterp.security.swagger-public:true}") boolean swaggerPublic) {
        return http
                .csrf(ServerHttpSecurity.CsrfSpec::disable)
                .cors(cors -> cors.configurationSource(corsConfigurationSource))
                .headers(headers -> headers
                        .frameOptions(frame -> frame.mode(Mode.DENY))
                        .contentTypeOptions(cto -> {})
                        .referrerPolicy(referrer -> referrer.policy(ReferrerPolicy.NO_REFERRER))
                        .cache(cache -> {}))
                .authorizeExchange(exchanges -> {
                    exchanges.pathMatchers("/actuator/health", "/actuator/health/**").permitAll();
                    exchanges.pathMatchers(org.springframework.http.HttpMethod.GET, "/api/v1/public/statistics").permitAll();
                    if (swaggerPublic) {
                        exchanges.pathMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll();
                    }
                    exchanges.pathMatchers("/api/v1/**").authenticated();
                    exchanges.anyExchange().authenticated();
                })
                .oauth2ResourceServer(oauth -> oauth
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(
                                new ReactiveJwtAuthenticationConverterAdapter(new KeycloakRealmRoleConverter())))
                        .authenticationEntryPoint(unauthorizedEntryPoint()))
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint(unauthorizedEntryPoint())
                        .accessDeniedHandler(accessDeniedHandler()))
                .build();
    }

    @Bean
    ReactiveJwtDecoder reactiveJwtDecoder(
            @Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri:}") String issuerUri,
            @Value("${spring.security.oauth2.resourceserver.jwt.jwk-set-uri:}") String jwkSetUri,
            @Value("${asseterp.security.jwt.expected-audience:asset-erp-api}") String expectedAudience) {
        String effectiveJwkUri = (jwkSetUri != null && !jwkSetUri.isBlank())
                ? jwkSetUri.trim()
                : issuerUri.trim() + "/protocol/openid-connect/certs";
        NimbusReactiveJwtDecoder decoder = NimbusReactiveJwtDecoder.withJwkSetUri(effectiveJwkUri).build();
        decoder.setJwtValidator(AssetraJwtValidators.buildValidator(issuerUri, expectedAudience));
        return decoder;
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource(
            @Value("${asseterp.security.cors.allowed-origins:http://localhost:3000}") String allowedOriginsCsv) {
        List<String> origins = Arrays.stream(allowedOriginsCsv.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty() && !"*".equals(s))
                .toList();
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(origins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of(
                HttpHeaders.AUTHORIZATION,
                HttpHeaders.CONTENT_TYPE,
                HttpHeaders.ACCEPT,
                CorrelationIdHolder.HEADER_NAME));
        config.setExposedHeaders(List.of(CorrelationIdHolder.HEADER_NAME));
        config.setAllowCredentials(false);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", config);
        return source;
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
