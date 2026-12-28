package com.asseterp.common.security;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class PrometheusScrapeAuthorizationTest {

    @Test
    void requiresMatchingBearerTokenWhenConfigured() {
        assertThat(PrometheusScrapeAuthorization.isAuthorized(
                "Bearer super-secret-token", "203.0.113.10", "super-secret-token", true)).isTrue();
        assertThat(PrometheusScrapeAuthorization.isAuthorized(
                "Bearer wrong-token", "127.0.0.1", "super-secret-token", true)).isFalse();
        assertThat(PrometheusScrapeAuthorization.isAuthorized(
                null, "127.0.0.1", "super-secret-token", true)).isFalse();
    }

    @Test
    void failsClosedWhenRequireTokenIsTrueAndUnset() {
        assertThat(PrometheusScrapeAuthorization.isAuthorized(
                null, "127.0.0.1", "", true)).isFalse();
        assertThat(PrometheusScrapeAuthorization.isAuthorized(
                null, "172.18.0.5", "   ", true)).isFalse();
    }

    @Test
    void restrictsUnconfiguredLocalDevToPrivateOrLoopbackAddresses() {
        assertThat(PrometheusScrapeAuthorization.isAuthorized(
                null, "127.0.0.1", "", false)).isTrue();
        assertThat(PrometheusScrapeAuthorization.isAuthorized(
                null, "172.18.0.5", "", false)).isTrue();
        assertThat(PrometheusScrapeAuthorization.isAuthorized(
                null, "203.0.113.10", "", false)).isFalse();
    }
}

