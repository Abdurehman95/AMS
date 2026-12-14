package com.asseterp.common.error;

import org.springframework.http.HttpStatus;

public class BusinessRuleException extends AssetErpException {
    public BusinessRuleException(String errorCode, HttpStatus status, String message) {
        super(errorCode, status, message);
    }

    public BusinessRuleException(String errorCode, String message) {
        super(errorCode, HttpStatus.UNPROCESSABLE_ENTITY, message);
    }
}

