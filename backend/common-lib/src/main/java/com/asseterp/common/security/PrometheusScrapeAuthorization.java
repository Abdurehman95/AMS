package com.asseterp.common.security;

import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * Verifies Prometheus scrape requests against an optional constant-time Bearer token.
 * Fails closed when {@code requireToken} is true and no token is configured.
 */
public final class PrometheusScrapeAuthorization {

    private static final String BEARER_PREFIX = "Bearer ";

    private PrometheusScrapeAuthorization() {
    }

    public static boolean isAuthorized(
            String authorizationHeader,
            String remoteAddress,
            String expectedToken,
            boolean requireToken) {
        String configured = expectedToken != null ? expectedToken.trim() : "";
        if (!configured.isEmpty()) {
            if (authorizationHeader == null || !authorizationHeader.startsWith(BEARER_PREFIX)) {
                return false;
            }
            String presented = authorizationHeader.substring(BEARER_PREFIX.length()).trim();
            return MessageDigest.isEqual(
                    configured.getBytes(StandardCharsets.UTF_8),
                    presented.getBytes(StandardCharsets.UTF_8));
        }

        if (requireToken) {
            return false;
        }

        return isPrivateOrLoopbackAddress(remoteAddress);
    }

    static boolean isPrivateOrLoopbackAddress(String remoteAddress) {
        if (remoteAddress == null || remoteAddress.isBlank()) {
            return false;
        }
        try {
            InetAddress addr = InetAddress.getByName(remoteAddress.trim());
            return addr.isLoopbackAddress() || addr.isSiteLocalAddress();
        } catch (Exception ex) {
            return false;
        }
    }
}

