package com.asseterp.asset.rbac.api.dto;

import com.asseterp.asset.rbac.domain.ActorCategory;
import java.util.List;

public record EffectiveAccessResponse(
        String subjectId,
        List<String> roles,
        List<ActorCategory> actorCategories,
        List<String> permissions,
        boolean custodianOnly
) {
}

