package com.asseterp.common.audit;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * Shared authentication contract for service-to-service audit ingestion into reporting-service.
 */
public final class InternalAuditAuth {

    public static final String HEADER_NAME = "X-Assetra-Internal-Audit-Token";

    private InternalAuditAuth() {
    }

    public static boolean matchesToken(String providedHeader, String expectedToken) {
        if (expectedToken == null || expectedToken.isBlank() || providedHeader == null || providedHeader.isBlank()) {
            return false;
        }
        return MessageDigest.isEqual(
                providedHeader.trim().getBytes(StandardCharsets.UTF_8),
                expectedToken.trim().getBytes(StandardCharsets.UTF_8));
    }
}

