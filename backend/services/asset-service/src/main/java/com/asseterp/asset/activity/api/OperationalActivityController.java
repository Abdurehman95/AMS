package com.asseterp.asset.activity.api;

import com.asseterp.asset.activity.api.dto.OperationalActivityResponse;
import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.activity.domain.ActivityScope;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.PermissionCodes;
import java.time.Instant;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/activity")
public class OperationalActivityController {

    private final OperationalActivityService activityService;

    public OperationalActivityController(OperationalActivityService activityService) {
        this.activityService = activityService;
    }

    @GetMapping
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.ACTIVITY_READ + "')")
    public ApiResponse<PageResponse<OperationalActivityResponse>> list(
            Authentication authentication,
            @RequestParam(required = false) ActivityScope scope,
            @RequestParam(required = false) String eventType,
            @RequestParam(required = false) String entityType,
            @RequestParam(required = false) String entityId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.ok(
                activityService.search(authentication, scope, eventType, entityType, entityId, from, to, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}
