package com.asseterp.common.audit;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Controlled exponential backoff schedule (2s, 4s, 8s, 16s...) for transactional outbox retries.
 */
public final class AuditOutboxBackoff {

    public static final long DEFAULT_BASE_SECONDS = 2L;
    public static final long DEFAULT_MAX_SECONDS = 1800L; // 30 minutes cap

    private AuditOutboxBackoff() {
    }

    public static Instant nextAttemptAt(Instant from, int completedAttempts) {
        return nextAttemptAt(from, completedAttempts, DEFAULT_BASE_SECONDS, DEFAULT_MAX_SECONDS, false);
    }

    public static Instant nextAttemptAt(
            Instant from,
            int completedAttempts,
            long baseSeconds,
            long maxSeconds,
            boolean jitterEnabled) {
        long safeBase = Math.max(1L, baseSeconds);
        long safeMax = Math.max(safeBase, maxSeconds);
        int exponent = Math.max(0, Math.min(completedAttempts - 1, 20));
        double raw = safeBase * Math.pow(2.0, exponent);
        long delaySeconds = (long) Math.min(safeMax, raw);
        if (jitterEnabled && delaySeconds > 1L) {
            long jitterBound = Math.max(1L, delaySeconds / 4L);
            long offset = ThreadLocalRandom.current().nextLong(0L, jitterBound + 1L);
            delaySeconds = Math.min(safeMax, delaySeconds + offset);
        }
        return from.plus(Duration.ofSeconds(delaySeconds));
    }

    public static String truncateError(Throwable ex) {
        if (ex == null) {
            return null;
        }
        String msg = ex.getClass().getSimpleName() + ": " + (ex.getMessage() != null ? ex.getMessage() : "unknown error");
        return msg.length() > 1000 ? msg.substring(0, 1000) : msg;
    }
}

