package com.asseterp.asset.software.api;

import com.asseterp.asset.software.api.dto.SoftwareProductRequest;
import com.asseterp.asset.software.api.dto.SoftwareProductResponse;
import com.asseterp.asset.software.application.SoftwareProductService;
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
@RequestMapping("/api/v1/software-products")
public class SoftwareProductController {

    private final SoftwareProductService productService;

    public SoftwareProductController(SoftwareProductService productService) {
        this.productService = productService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_PRODUCT_MANAGE')")
    public ApiResponse<SoftwareProductResponse> create(@Valid @RequestBody SoftwareProductRequest request) {
        return ApiResponse.ok(
                "Software product created",
                productService.create(request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_READ')")
    public ApiResponse<PageResponse<SoftwareProductResponse>> list(
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String query,
            Pageable pageable) {
        return ApiResponse.ok(
                "Software products retrieved",
                productService.search(active, query, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_READ')")
    public ApiResponse<SoftwareProductResponse> get(@PathVariable Long id) {
        return ApiResponse.ok(
                "Software product retrieved",
                productService.getById(id),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, 'SOFTWARE_PRODUCT_MANAGE')")
    public ApiResponse<SoftwareProductResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody SoftwareProductRequest request) {
        return ApiResponse.ok(
                "Software product updated",
                productService.update(id, request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

