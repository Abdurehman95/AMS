package com.asseterp.maintenance.config;

import com.asseterp.common.audit.InternalAuditAuth;
import com.asseterp.common.logging.CorrelationIdFilter;
import com.asseterp.common.persistence.KeycloakAuditorAware;
import com.asseterp.common.security.AssetraJwtValidators;
import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.asseterp.common.security.PrometheusScrapeAuthorization;
import com.asseterp.common.security.RemotePermissionAuthorizationService;
import com.asseterp.common.security.RestAccessDeniedHandler;
import com.asseterp.common.security.RestAuthenticationEntryPoint;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.data.domain.AuditorAware;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import org.springframework.web.client.RestClient;

@Configuration
public class SecurityConfig {

    @Bean
    @Order(1)
    SecurityFilterChain prometheusSecurityFilterChain(
            HttpSecurity http,
            @Value("${asseterp.monitoring.prometheus-token:}") String scrapeToken,
            @Value("${asseterp.monitoring.require-scrape-token:false}") boolean requireToken) throws Exception {
        RestAuthenticationEntryPoint authEntryPoint = new RestAuthenticationEntryPoint();
        return http
                .securityMatcher("/actuator/prometheus")
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .anyRequest().access((authentication, context) -> {
                            var req = context.getRequest();
                            boolean allowed = PrometheusScrapeAuthorization.isAuthorized(
                                    req.getHeader(HttpHeaders.AUTHORIZATION),
                                    req.getRemoteAddr(),
                                    scrapeToken,
                                    requireToken);
                            return new AuthorizationDecision(allowed);
                        }))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(authEntryPoint)
                        .accessDeniedHandler((req, res, e) -> authEntryPoint.commence(req, res, null)))
                .build();
    }

    @Bean
    @Order(2)
    SecurityFilterChain internalEventsSecurityFilterChain(
            HttpSecurity http,
            @Value("${asseterp.audit.internal-token:}") String internalToken) throws Exception {
        RestAuthenticationEntryPoint authEntryPoint = new RestAuthenticationEntryPoint();
        RestAccessDeniedHandler accessDeniedHandler = new RestAccessDeniedHandler();

        return http
                .securityMatcher("/internal/v1/events/**")
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .anyRequest().access((authenticationSupplier, context) -> {
                            String provided = context.getRequest().getHeader(InternalAuditAuth.HEADER_NAME);
                            if (InternalAuditAuth.matchesToken(provided, internalToken)) {
                                return new AuthorizationDecision(true);
                            }
                            var authObj = authenticationSupplier.get();
                            boolean isInternalService = authObj != null
                                    && authObj.isAuthenticated()
                                    && authObj.getAuthorities().stream()
                                            .anyMatch(ga -> "ROLE_INTERNAL_SERVICE".equals(ga.getAuthority()));
                            return new AuthorizationDecision(isInternalService);
                        }))
                .oauth2ResourceServer(oauth -> oauth
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(new KeycloakRealmRoleConverter()))
                        .authenticationEntryPoint(authEntryPoint))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(authEntryPoint)
                        .accessDeniedHandler(accessDeniedHandler))
                .addFilterAfter(new CorrelationIdFilter(), BearerTokenAuthenticationFilter.class)
                .build();
    }

    @Bean
    @Order(3)
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            @Value("${asseterp.security.swagger-public:true}") boolean swaggerPublic) throws Exception {
        RestAuthenticationEntryPoint authEntryPoint = new RestAuthenticationEntryPoint();
        RestAccessDeniedHandler accessDeniedHandler = new RestAccessDeniedHandler();

        return http
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .headers(headers -> headers
                        .contentTypeOptions(cto -> {})
                        .frameOptions(frame -> frame.deny())
                        .referrerPolicy(ref -> ref.policy(ReferrerPolicy.NO_REFERRER))
                        .cacheControl(cache -> {}))
                .authorizeHttpRequests(auth -> {
                    auth.requestMatchers("/actuator/health", "/actuator/health/**").permitAll();
                    auth.requestMatchers(org.springframework.http.HttpMethod.GET, "/api/v1/public/maintenance-statistics").permitAll();
                    if (swaggerPublic) {
                        auth.requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll();
                    }
                    auth.anyRequest().authenticated();
                })
                .oauth2ResourceServer(oauth -> oauth
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(new KeycloakRealmRoleConverter()))
                        .authenticationEntryPoint(authEntryPoint))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(authEntryPoint)
                        .accessDeniedHandler(accessDeniedHandler))
                .addFilterAfter(new CorrelationIdFilter(), BearerTokenAuthenticationFilter.class)
                .build();
    }

    @Bean
    JwtDecoder jwtDecoder(
            @Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri:}") String issuerUri,
            @Value("${spring.security.oauth2.resourceserver.jwt.jwk-set-uri:}") String jwkSetUri,
            @Value("${asseterp.security.jwt.expected-audience:asset-erp-api}") String expectedAudience) {
        String effectiveJwkUri = (jwkSetUri != null && !jwkSetUri.isBlank())
                ? jwkSetUri.trim()
                : issuerUri.trim() + "/protocol/openid-connect/certs";
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri(effectiveJwkUri).build();
        decoder.setJwtValidator(AssetraJwtValidators.buildValidator(issuerUri, expectedAudience));
        return decoder;
    }

    @Bean
    AuditorAware<String> auditorProvider() {
        return new KeycloakAuditorAware();
    }

    @Bean("authz")
    RemotePermissionAuthorizationService authorizationService(
            RestClient.Builder restClientBuilder,
            @Value("${asseterp.integration.asset-service-url:http://localhost:8081}") String assetServiceUrl,
            @Value("${asseterp.security.rbac.allow-default-fallback:false}") boolean allowDefaultFallback) {
        return new RemotePermissionAuthorizationService(restClientBuilder, assetServiceUrl, allowDefaultFallback);
    }

    @Bean
    RestClient.Builder restClientBuilder() {
        java.net.http.HttpClient httpClient = java.net.http.HttpClient.newBuilder()
                .connectTimeout(java.time.Duration.ofSeconds(3))
                .build();
        var factory = new org.springframework.http.client.JdkClientHttpRequestFactory(httpClient);
        factory.setReadTimeout(java.time.Duration.ofSeconds(5));
        return RestClient.builder().requestFactory(factory);
    }
}
