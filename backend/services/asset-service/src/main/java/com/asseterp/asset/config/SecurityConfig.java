package com.asseterp.asset.config;

import com.asseterp.asset.rbac.api.dto.EffectiveAccessResponse;
import com.asseterp.asset.rbac.application.AuthorizationService;
import com.asseterp.asset.rbac.application.DynamicPermissionEvaluator;
import com.asseterp.common.logging.CorrelationIdFilter;
import com.asseterp.common.persistence.KeycloakAuditorAware;
import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.asseterp.common.security.RestAccessDeniedHandler;
import com.asseterp.common.security.RestAuthenticationEntryPoint;
import java.util.ArrayList;
import java.util.List;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.data.domain.AuditorAware;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.client.RestClient;

@Configuration
public class SecurityConfig {

    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            ObjectProvider<DynamicPermissionEvaluator> dynamicEvaluatorProvider) throws Exception {
        RestAuthenticationEntryPoint authEntryPoint = new RestAuthenticationEntryPoint();
        RestAccessDeniedHandler accessDeniedHandler = new RestAccessDeniedHandler();
        Converter<Jwt, AbstractAuthenticationToken> jwtConverter =
                buildJwtConverter(dynamicEvaluatorProvider);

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
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(jwtConverter))
                        .authenticationEntryPoint(authEntryPoint))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(authEntryPoint)
                        .accessDeniedHandler(accessDeniedHandler))
                .addFilterAfter(new CorrelationIdFilter(), BearerTokenAuthenticationFilter.class)
                .build();
    }

    private static Converter<Jwt, AbstractAuthenticationToken> buildJwtConverter(
            ObjectProvider<DynamicPermissionEvaluator> dynamicEvaluatorProvider) {
        KeycloakRealmRoleConverter baseConverter = new KeycloakRealmRoleConverter();
        return jwt -> {
            AbstractAuthenticationToken baseToken = baseConverter.convert(jwt);
            DynamicPermissionEvaluator evaluator = dynamicEvaluatorProvider.getIfAvailable();
            if (evaluator == null || baseToken == null) {
                return baseToken;
            }
            EffectiveAccessResponse access = evaluator.resolveAccess(baseToken);
            List<GrantedAuthority> enriched = new ArrayList<>(baseToken.getAuthorities());
            access.actorCategories().forEach(actor ->
                    enriched.add(new SimpleGrantedAuthority("ACTOR_" + actor.name())));
            access.permissions().forEach(perm ->
                    enriched.add(new SimpleGrantedAuthority("PERM_" + perm)));
            return new JwtAuthenticationToken(jwt, enriched, baseToken.getName());
        };
    }

    @Bean
    AuditorAware<String> auditorProvider() {
        return new KeycloakAuditorAware();
    }

    @Bean("authz")
    AuthorizationService authorizationService(ObjectProvider<DynamicPermissionEvaluator> dynamicEvaluatorProvider) {
        return new AuthorizationService(dynamicEvaluatorProvider);
    }

    @Bean
    RestClient.Builder restClientBuilder() {
        var factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(java.time.Duration.ofSeconds(3));
        factory.setReadTimeout(java.time.Duration.ofSeconds(5));
        return RestClient.builder().requestFactory(factory);
    }
}

