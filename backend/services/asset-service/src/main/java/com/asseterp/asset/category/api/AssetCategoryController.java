package com.asseterp.asset.category.api;

import com.asseterp.asset.category.api.dto.AssetCategoryResponse;
import com.asseterp.asset.category.api.dto.CreateAssetCategoryRequest;
import com.asseterp.asset.category.api.dto.UpdateAssetCategoryRequest;
import com.asseterp.asset.category.application.AssetCategoryService;
import com.asseterp.asset.category.domain.CategoryType;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/asset-categories")
public class AssetCategoryController {

    private final AssetCategoryService categoryService;

    public AssetCategoryController(AssetCategoryService categoryService) {
        this.categoryService = categoryService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'DEPARTMENT_CATEGORY_MANAGE')")
    public ApiResponse<AssetCategoryResponse> create(@Valid @RequestBody CreateAssetCategoryRequest request) {
        return ApiResponse.ok(
                "Asset category created",
                categoryService.create(request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<PageResponse<AssetCategoryResponse>> list(
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) CategoryType categoryType,
            @RequestParam(required = false) String query,
            Pageable pageable) {
        return ApiResponse.ok(
                "Asset categories retrieved",
                categoryService.search(active, categoryType, query, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<AssetCategoryResponse> get(@PathVariable Long id) {
        return ApiResponse.ok(
                "Asset category retrieved",
                categoryService.getById(id),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, 'DEPARTMENT_CATEGORY_MANAGE')")
    public ApiResponse<AssetCategoryResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateAssetCategoryRequest request) {
        return ApiResponse.ok(
                "Asset category updated",
                categoryService.update(id, request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/{id}/deactivation")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("@authz.hasPermission(authentication, 'DEPARTMENT_CATEGORY_DEACTIVATE')")
    public void deactivate(@PathVariable Long id) {
        categoryService.deactivate(id);
    }
}

