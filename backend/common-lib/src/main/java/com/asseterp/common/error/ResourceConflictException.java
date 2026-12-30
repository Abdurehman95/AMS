package com.asseterp.common.error;

import java.util.Map;
import org.springframework.http.HttpStatus;

public class ResourceConflictException extends AssetErpException {
    public ResourceConflictException(String message) {
        super(ErrorCode.RESOURCE_CONFLICT.name(), HttpStatus.CONFLICT, message);
    }

    public ResourceConflictException(String errorCode, String message) {
        super(errorCode, HttpStatus.CONFLICT, message);
    }

    public ResourceConflictException(String errorCode, String message, Map<String, Object> properties) {
        super(errorCode, HttpStatus.CONFLICT, message, properties);
    }
}

