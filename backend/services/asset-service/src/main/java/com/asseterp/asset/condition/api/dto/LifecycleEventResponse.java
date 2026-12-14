package com.asseterp.asset.condition.api.dto;

import java.time.Instant;
import java.util.Map;

public record LifecycleEventResponse(
        String eventType,
        Instant timestamp,
        String actorSubjectId,
        String summary,
        Map<String, Object> metadata
) {
}

