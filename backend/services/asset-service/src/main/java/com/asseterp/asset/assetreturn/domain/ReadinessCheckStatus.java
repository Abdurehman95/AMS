package com.asseterp.asset.assetreturn.domain;

public enum ReadinessCheckStatus {
    COMPLETED,
    PENDING,
    NOT_APPLICABLE;

    public boolean isSatisfied() {
        return this == COMPLETED || this == NOT_APPLICABLE;
    }
}

