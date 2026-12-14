package com.asseterp.common.error;

import org.springframework.http.HttpStatus;

public class ResourceConflictException extends AssetErpException {
    public ResourceConflictException(String message) {
        super(ErrorCode.RESOURCE_CONFLICT.name(), HttpStatus.CONFLICT, message);
    }

    public ResourceConflictException(String errorCode, String message) {
        super(errorCode, HttpStatus.CONFLICT, message);
    }
}

