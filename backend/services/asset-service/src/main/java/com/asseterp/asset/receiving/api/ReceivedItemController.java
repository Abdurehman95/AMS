package com.asseterp.asset.receiving.api;

import com.asseterp.asset.receiving.api.dto.AddReceivedItemRequest;
import com.asseterp.asset.receiving.api.dto.QualifyReceivedItemRequest;
import com.asseterp.asset.receiving.api.dto.ReceivedItemResponse;
import com.asseterp.asset.receiving.api.dto.VerifyReceivedItemRequest;
import com.asseterp.asset.receiving.application.ReceivingService;
import com.asseterp.asset.receiving.domain.QualificationStatus;
import com.asseterp.asset.receiving.domain.ReceivedItemType;
import com.asseterp.asset.receiving.domain.VerificationStatus;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/received-items")
public class ReceivedItemController {

    private final ReceivingService receivingService;

    public ReceivedItemController(ReceivingService receivingService) {
        this.receivingService = receivingService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'RECEIVING_CREATE')")
    public ApiResponse<ReceivedItemResponse> addItem(@Valid @RequestBody AddReceivedItemRequest request) {
        return ApiResponse.ok(
                "Received item recorded",
                receivingService.addItem(request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("@authz.hasPermission(authentication, 'RECEIVING_READ')")
    public ApiResponse<PageResponse<ReceivedItemResponse>> list(
            @RequestParam(required = false) Long receivingRecordId,
            @RequestParam(required = false) ReceivedItemType itemType,
            @RequestParam(required = false) VerificationStatus verificationStatus,
            @RequestParam(required = false) QualificationStatus qualificationStatus,
            @RequestParam(required = false) String query,
            Pageable pageable) {
        return ApiResponse.ok(
                "Received items retrieved",
                receivingService.searchItems(
                        receivingRecordId, itemType, verificationStatus, qualificationStatus, query, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, 'RECEIVING_READ')")
    public ApiResponse<ReceivedItemResponse> get(@PathVariable Long id) {
        return ApiResponse.ok(
                "Received item retrieved",
                receivingService.getItem(id),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/verification")
    @PreAuthorize("@authz.hasPermission(authentication, 'RECEIVING_VERIFY')")
    public ApiResponse<ReceivedItemResponse> verify(
            @PathVariable Long id,
            @Valid @RequestBody VerifyReceivedItemRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Received item verification recorded",
                receivingService.verifyItem(id, request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/qualification")
    @PreAuthorize("@authz.hasPermission(authentication, 'ITEM_QUALIFY')")
    public ApiResponse<ReceivedItemResponse> qualify(
            @PathVariable Long id,
            @Valid @RequestBody QualifyReceivedItemRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Received item qualification recorded",
                receivingService.qualifyItem(id, request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

