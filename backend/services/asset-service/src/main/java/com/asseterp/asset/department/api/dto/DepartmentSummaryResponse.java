package com.asseterp.asset.department.api.dto;

import com.asseterp.asset.employee.api.dto.CustodianSummaryResponse;
import java.util.List;

public record DepartmentSummaryResponse(
        DepartmentResponse department,
        long activeCustodianCount,
        long totalEmployeeCount,
        long activeAssignedAssetCount,
        long pendingConfirmationAssetCount,
        long totalAssignmentHistoryCount,
        List<CustodianSummaryResponse> custodians
) {
}

