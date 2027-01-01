package com.asseterp.asset.assetreturn.domain;

import com.asseterp.asset.asset.domain.AssetCondition;

public enum CheckInCondition {
    GOOD,
    FAIR,
    DAMAGED,
    FAULTY;

    public boolean requiresMaintenance() {
        return this == DAMAGED || this == FAULTY;
    }

    public AssetCondition toAssetCondition() {
        return switch (this) {
            case GOOD -> AssetCondition.GOOD;
            case FAIR -> AssetCondition.FAIR;
            case DAMAGED, FAULTY -> AssetCondition.DAMAGED;
        };
    }
}

