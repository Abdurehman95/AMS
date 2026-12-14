package com.asseterp.common.error;

import org.springframework.http.HttpStatus;

public class ForbiddenOperationException extends AssetErpException {
    public ForbiddenOperationException(String message) {
        super(ErrorCode.ACCESS_DENIED.name(), HttpStatus.FORBIDDEN, message);
    }

    public ForbiddenOperationException(String errorCode, String message) {
        super(errorCode, HttpStatus.FORBIDDEN, message);
    }
}

