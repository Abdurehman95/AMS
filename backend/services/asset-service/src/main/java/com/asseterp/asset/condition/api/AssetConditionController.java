package com.asseterp.asset.condition.api;

import com.asseterp.asset.condition.api.dto.AssetConditionHistoryResponse;
import com.asseterp.asset.condition.api.dto.ChangeConditionRequest;
import com.asseterp.asset.condition.api.dto.LifecycleEventResponse;
import com.asseterp.asset.condition.application.AssetConditionService;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/assets/{assetId}")
public class AssetConditionController {

    private final AssetConditionService conditionService;

    public AssetConditionController(AssetConditionService conditionService) {
        this.conditionService = conditionService;
    }

    @PostMapping("/condition-history")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'CONDITION_UPDATE')")
    public ApiResponse<AssetConditionHistoryResponse> changeCondition(
            @PathVariable Long assetId,
            @Valid @RequestBody ChangeConditionRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Asset condition updated",
                conditionService.changeCondition(assetId, request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/condition-history")
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_READ')")
    public ApiResponse<PageResponse<AssetConditionHistoryResponse>> getConditionHistory(
            @PathVariable Long assetId,
            Pageable pageable,
            Authentication authentication) {
        return ApiResponse.ok(
                "Condition history retrieved",
                conditionService.listConditionHistory(assetId, pageable, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/lifecycle-history")
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSIGNMENT_READ')")
    public ApiResponse<List<LifecycleEventResponse>> getLifecycleHistory(@PathVariable Long assetId) {
        return ApiResponse.ok(
                "Lifecycle history retrieved",
                conditionService.getLifecycleHistory(assetId),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

