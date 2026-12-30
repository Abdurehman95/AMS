package com.asseterp.common.error;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;

/**
 * Base exception carrying a stable domain error code, HTTP status, and optional problem properties.
 */
public abstract class AssetErpException extends RuntimeException {

    private final String errorCode;
    private final HttpStatus status;
    private final Map<String, Object> properties;

    protected AssetErpException(String errorCode, HttpStatus status, String message) {
        this(errorCode, status, message, null, Collections.emptyMap());
    }

    protected AssetErpException(String errorCode, HttpStatus status, String message, Throwable cause) {
        this(errorCode, status, message, cause, Collections.emptyMap());
    }

    protected AssetErpException(
            String errorCode,
            HttpStatus status,
            String message,
            Map<String, Object> properties) {
        this(errorCode, status, message, null, properties);
    }

    protected AssetErpException(
            String errorCode,
            HttpStatus status,
            String message,
            Throwable cause,
            Map<String, Object> properties) {
        super(message, cause);
        this.errorCode = errorCode;
        this.status = status;
        this.properties = properties == null || properties.isEmpty()
                ? Collections.emptyMap()
                : Collections.unmodifiableMap(new LinkedHashMap<>(properties));
    }

    public String getErrorCode() {
        return errorCode;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public Map<String, Object> getProperties() {
        return properties;
    }
}

