package com.asseterp.common.logging;

import org.slf4j.MDC;

/**
 * Shared correlation ID constants and MDC helpers.
 */
public final class CorrelationIdHolder {

    public static final String HEADER_NAME = "X-Correlation-ID";
    public static final String MDC_KEY = "correlationId";
    public static final String USER_MDC_KEY = "userId";

    private CorrelationIdHolder() {
    }

    public static String getCurrentCorrelationId() {
        return MDC.get(MDC_KEY);
    }
}

