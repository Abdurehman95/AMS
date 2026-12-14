package com.asseterp.common.api;

import java.time.Instant;

/**
 * Standard response envelope for REST API payloads.
 */
public record ApiResponse<T>(
        boolean success,
        String message,
        T data,
        Instant timestamp,
        String correlationId
) {
    public static <T> ApiResponse<T> ok(String message, T data, String correlationId) {
        return new ApiResponse<>(true, message, data, Instant.now(), correlationId);
    }

    public static <T> ApiResponse<T> ok(T data, String correlationId) {
        return new ApiResponse<>(true, "Success", data, Instant.now(), correlationId);
    }
}

