package com.asseterp.maintenance.config;

import com.asseterp.common.logging.CorrelationIdFilter;
import com.asseterp.common.persistence.KeycloakAuditorAware;
import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.asseterp.common.security.RemotePermissionAuthorizationService;
import com.asseterp.common.security.RestAccessDeniedHandler;
import com.asseterp.common.security.RestAuthenticationEntryPoint;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.AuditorAware;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.client.RestClient;

@Configuration
public class SecurityConfig {

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        RestAuthenticationEntryPoint authEntryPoint = new RestAuthenticationEntryPoint();
        RestAccessDeniedHandler accessDeniedHandler = new RestAccessDeniedHandler();

        return http
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(
                                "/actuator/health",
                                "/actuator/health/**",
                                "/v3/api-docs/**",
                                "/swagger-ui/**",
                                "/swagger-ui.html"
                        ).permitAll()
                        .anyRequest().authenticated())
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
    AuditorAware<String> auditorProvider() {
        return new KeycloakAuditorAware();
    }

    @Bean("authz")
    RemotePermissionAuthorizationService authorizationService(
            RestClient.Builder restClientBuilder,
            @Value("${asseterp.integration.asset-service-url:http://localhost:8081}") String assetServiceUrl) {
        return new RemotePermissionAuthorizationService(restClientBuilder, assetServiceUrl);
    }

    @Bean
    RestClient.Builder restClientBuilder() {
        var factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(java.time.Duration.ofSeconds(3));
        factory.setReadTimeout(java.time.Duration.ofSeconds(5));
        return RestClient.builder().requestFactory(factory);
    }
}

