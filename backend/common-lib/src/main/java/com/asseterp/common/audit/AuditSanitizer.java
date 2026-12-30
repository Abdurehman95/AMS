package com.asseterp.common.audit;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Recursively redacts sensitive authentication, secret, and license-key fields before persisting
 * audit payloads into outbox tables or reporting_db.audit_logs.
 */
public final class AuditSanitizer {

    private static final Set<String> SENSITIVE_KEY_FRAGMENTS = Set.of(
            "password",
            "passwd",
            "secret",
            "token",
            "access_token",
            "refresh_token",
            "id_token",
            "authorization",
            "credential",
            "licensekey",
            "license_key",
            "productkey",
            "product_key",
            "apikey",
            "api_key",
            "private_key",
            "client_secret");

    private AuditSanitizer() {
    }

    public static Map<String, Object> sanitizeMap(Map<String, Object> raw) {
        if (raw == null || raw.isEmpty()) {
            return Map.of();
        }
        Map<String, Object> sanitized = new LinkedHashMap<>();
        raw.forEach((key, value) -> {
            if (key == null) {
                return;
            }
            if (isSensitiveKey(key)) {
                sanitized.put(key, "[REDACTED]");
            } else {
                sanitized.put(key, sanitizeValue(value));
            }
        });
        return sanitized;
    }

    public static boolean isSensitiveKey(String key) {
        String lower = key.toLowerCase(Locale.ROOT);
        for (String fragment : SENSITIVE_KEY_FRAGMENTS) {
            if (lower.contains(fragment)) {
                return true;
            }
        }
        return false;
    }

    private static Object sanitizeValue(Object value) {
        if (value instanceof Map<?, ?> nested) {
            Map<String, Object> copy = new LinkedHashMap<>();
            nested.forEach((k, v) -> {
                if (k != null) {
                    copy.put(String.valueOf(k), v);
                }
            });
            return sanitizeMap(copy);
        }
        if (value instanceof List<?> list) {
            List<Object> copy = new ArrayList<>(list.size());
            for (Object item : list) {
                copy.add(sanitizeValue(item));
            }
            return copy;
        }
        return value;
    }
}

