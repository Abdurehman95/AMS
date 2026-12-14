package com.asseterp.common.error;

import org.springframework.http.HttpStatus;

/**
 * Base exception carrying a stable domain error code and HTTP status.
 */
public abstract class AssetErpException extends RuntimeException {

    private final String errorCode;
    private final HttpStatus status;

    protected AssetErpException(String errorCode, HttpStatus status, String message) {
        super(message);
        this.errorCode = errorCode;
        this.status = status;
    }

    protected AssetErpException(String errorCode, HttpStatus status, String message, Throwable cause) {
        super(message, cause);
        this.errorCode = errorCode;
        this.status = status;
    }

    public String getErrorCode() {
        return errorCode;
    }

    public HttpStatus getStatus() {
        return status;
    }
}

