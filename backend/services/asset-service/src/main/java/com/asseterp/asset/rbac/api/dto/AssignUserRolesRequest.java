package com.asseterp.asset.rbac.api.dto;

import java.util.List;

public record AssignUserRolesRequest(
        String username,
        List<Long> roleIds,
        List<String> roleNames
) {
}

