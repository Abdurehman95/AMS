package com.asseterp.asset.activity.api.dto;

import com.asseterp.asset.activity.domain.ActivityScope;
import com.asseterp.asset.activity.domain.OperationalActivity;
import java.time.Instant;

public record OperationalActivityResponse(
        Long id,
        String eventId,
        String eventType,
        String actorSubjectId,
        ActivityScope scope,
        String entityType,
        String entityId,
        String resourceReference,
        String targetSubjectId,
        String summary,
        String outcome,
        Instant occurredAt) {

    public static OperationalActivityResponse from(OperationalActivity a) {
        return new OperationalActivityResponse(
                a.getId(),
                a.getEventId(),
                a.getEventType(),
                a.getActorSubjectId(),
                a.getScope(),
                a.getEntityType(),
                a.getEntityId(),
                a.getResourceReference(),
                a.getTargetSubjectId(),
                a.getSummary(),
                a.getOutcome(),
                a.getOccurredAt());
    }
}

