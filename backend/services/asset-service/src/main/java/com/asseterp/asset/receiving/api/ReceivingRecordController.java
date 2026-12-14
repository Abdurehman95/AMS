package com.asseterp.asset.receiving.api;

import com.asseterp.asset.receiving.api.dto.CreateReceivingRecordRequest;
import com.asseterp.asset.receiving.api.dto.ReceivingRecordResponse;
import com.asseterp.asset.receiving.application.ReceivingService;
import com.asseterp.asset.receiving.domain.ReceivingType;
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
@RequestMapping("/api/v1/receiving-records")
public class ReceivingRecordController {

    private final ReceivingService receivingService;

    public ReceivingRecordController(ReceivingService receivingService) {
        this.receivingService = receivingService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('STORE_OFFICER')")
    public ApiResponse<ReceivingRecordResponse> create(
            @Valid @RequestBody CreateReceivingRecordRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Receiving record created",
                receivingService.createRecord(request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('STORE_OFFICER','ASSET_OFFICER','AUDITOR','AUTHORIZED_MANAGER','SYSTEM_ADMIN')")
    public ApiResponse<PageResponse<ReceivingRecordResponse>> list(
            @RequestParam(required = false) ReceivingType receivingType,
            @RequestParam(required = false) String query,
            Pageable pageable) {
        return ApiResponse.ok(
                "Receiving records retrieved",
                receivingService.searchRecords(receivingType, query, pageable),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('STORE_OFFICER','ASSET_OFFICER','AUDITOR','AUTHORIZED_MANAGER','SYSTEM_ADMIN')")
    public ApiResponse<ReceivingRecordResponse> get(@PathVariable Long id) {
        return ApiResponse.ok(
                "Receiving record retrieved",
                receivingService.getRecord(id),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

