package com.asseterp.maintenance.diagnosis.domain;

public enum RepairClassification {
    ROUTINE_REPAIR,
    MINOR_REPLACEMENT,
    MAJOR_REPLACEMENT;

    public boolean requiresManagerApproval() {
        return this == MAJOR_REPLACEMENT;
    }
}

