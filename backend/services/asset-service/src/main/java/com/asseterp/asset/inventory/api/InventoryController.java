package com.asseterp.asset.inventory.api;

import com.asseterp.asset.inventory.api.dto.InventoryDtos.CreateInventoryItemRequest;
import com.asseterp.asset.inventory.api.dto.InventoryDtos.InventoryAlertResponse;
import com.asseterp.asset.inventory.api.dto.InventoryDtos.InventoryItemResponse;
import com.asseterp.asset.inventory.api.dto.InventoryDtos.InventoryTransactionRequest;
import com.asseterp.asset.inventory.api.dto.InventoryDtos.InventoryTransactionResponse;
import com.asseterp.asset.inventory.api.dto.InventoryDtos.UpdateInventoryItemRequest;
import com.asseterp.asset.inventory.application.InventoryService;
import com.asseterp.asset.inventory.domain.InventoryAlertStatus;
import com.asseterp.asset.inventory.domain.InventoryItemType;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.PermissionCodes;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class InventoryController {

    private final InventoryService service;

    public InventoryController(InventoryService service) {
        this.service = service;
    }

    @GetMapping("/api/v1/inventory-items")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.INVENTORY_READ + "')")
    public ApiResponse<PageResponse<InventoryItemResponse>> list(
            @RequestParam(required = false) String query,
            @RequestParam(required = false) InventoryItemType itemType,
            @RequestParam(required = false) Boolean lowStockOnly,
            @RequestParam(required = false) Boolean active,
            @PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.ok(service.search(query, itemType, lowStockOnly, active, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/api/v1/inventory-items/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.INVENTORY_READ + "')")
    public ApiResponse<InventoryItemResponse> get(@PathVariable Long id) {
        return ApiResponse.ok(service.get(id), CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/api/v1/inventory-items")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.INVENTORY_MANAGE + "')")
    public ApiResponse<InventoryItemResponse> create(
            @Valid @RequestBody CreateInventoryItemRequest request,
            Authentication authentication) {
        return ApiResponse.ok("Inventory item created", service.create(request, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/api/v1/inventory-items/{id}")
    @PreAuthorize("@authz.hasAnyPermission(authentication, '" + PermissionCodes.INVENTORY_MANAGE + "','" + PermissionCodes.INVENTORY_THRESHOLD_MANAGE + "')")
    public ApiResponse<InventoryItemResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateInventoryItemRequest request,
            Authentication authentication) {
        return ApiResponse.ok("Inventory item updated", service.update(id, request, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/api/v1/inventory-items/{id}/transactions")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.INVENTORY_MANAGE + "')")
    public ApiResponse<InventoryTransactionResponse> recordTransaction(
            @PathVariable Long id,
            @Valid @RequestBody InventoryTransactionRequest request,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKeyHeader,
            Authentication authentication) {
        return ApiResponse.ok("Inventory transaction recorded",
                service.recordTransaction(id, request, idempotencyKeyHeader, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/api/v1/inventory-items/{id}/transactions")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.INVENTORY_READ + "')")
    public ApiResponse<PageResponse<InventoryTransactionResponse>> listTransactions(
            @PathVariable Long id,
            @PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.ok(service.listTransactions(id, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/api/v1/inventory-alerts")
    @PreAuthorize("@authz.hasPermission(authentication, '" + PermissionCodes.INVENTORY_ALERT_READ + "')")
    public ApiResponse<PageResponse<InventoryAlertResponse>> listAlerts(
            @RequestParam(required = false) InventoryAlertStatus status,
            @PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.ok(service.listAlerts(status, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}
