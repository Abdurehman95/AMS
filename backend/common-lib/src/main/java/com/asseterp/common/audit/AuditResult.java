package com.asseterp.common.audit;

public enum AuditResult {
    SUCCESS,
    FAILED,
    REJECTED;

    public static AuditResult normalize(String raw) {
        if (raw == null || raw.isBlank()) {
            return SUCCESS;
        }
        try {
            return AuditResult.valueOf(raw.trim().toUpperCase(java.util.Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            return SUCCESS;
        }
    }
}

