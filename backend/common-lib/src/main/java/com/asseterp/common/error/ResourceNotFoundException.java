package com.asseterp.common.error;

import org.springframework.http.HttpStatus;

public class ResourceNotFoundException extends AssetErpException {
    public ResourceNotFoundException(String message) {
        super(ErrorCode.RESOURCE_NOT_FOUND.name(), HttpStatus.NOT_FOUND, message);
    }

    public ResourceNotFoundException(String errorCode, String message) {
        super(errorCode, HttpStatus.NOT_FOUND, message);
    }
}

