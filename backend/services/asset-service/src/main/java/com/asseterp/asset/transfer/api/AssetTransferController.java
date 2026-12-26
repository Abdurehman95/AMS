package com.asseterp.asset.transfer.api;

import com.asseterp.asset.transfer.api.dto.AssetTransferHistoryResponse;
import com.asseterp.asset.transfer.api.dto.AssetTransferResponse;
import com.asseterp.asset.transfer.api.dto.ConfirmTransferReceiptRequest;
import com.asseterp.asset.transfer.api.dto.SubmitTransferRequest;
import com.asseterp.asset.transfer.api.dto.TransferActionReasonRequest;
import com.asseterp.asset.transfer.api.dto.TransferDecisionRequest;
import java.util.List;
import com.asseterp.asset.transfer.application.AssetTransferService;
import com.asseterp.asset.transfer.domain.TransferStatus;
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
@RequestMapping("/api/v1/transfers")
public class AssetTransferController {

    private final AssetTransferService transferService;

    public AssetTransferController(AssetTransferService transferService) {
        this.transferService = transferService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'TRANSFER_SUBMIT')")
    public ApiResponse<AssetTransferResponse> submit(
            @Valid @RequestBody SubmitTransferRequest request,
            Authentication authentication) {
        return ApiResponse.ok(
                "Transfer request submitted",
                transferService.submit(request, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("@authz.hasPermission(authentication, 'TRANSFER_READ')")
    public ApiResponse<PageResponse<AssetTransferResponse>> search(
            @RequestParam(required = false) Long assetId,
            @RequestParam(required = false) TransferStatus status,
            Pageable pageable,
            Authentication authentication) {
        return ApiResponse.ok(
                "Transfer requests retrieved",
                transferService.search(assetId, status, pageable, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, 'TRANSFER_READ')")
    public ApiResponse<AssetTransferResponse> getById(
            @PathVariable Long id,
            Authentication authentication) {
        return ApiResponse.ok(
                "Transfer request retrieved",
                transferService.getById(id, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/approval")
    @PreAuthorize("@authz.hasPermission(authentication, 'TRANSFER_APPROVE')")
    public ApiResponse<AssetTransferResponse> decide(
            @PathVariable Long id,
            @Valid @RequestBody TransferDecisionRequest request,
            Authentication authentication) {
        String manager = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Transfer decision recorded",
                transferService.decide(id, request, manager),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/processing")
    @PreAuthorize("@authz.hasPermission(authentication, 'TRANSFER_PROCESS')")
    public ApiResponse<AssetTransferResponse> process(
            @PathVariable Long id,
            Authentication authentication) {
        String officer = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Transfer processed",
                transferService.process(id, officer),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/receipt-confirmation")
    @PreAuthorize("@authz.hasPermission(authentication, 'TRANSFER_RECEIPT_CONFIRM')")
    public ApiResponse<AssetTransferResponse> confirmReceipt(
            @PathVariable Long id,
            @RequestBody(required = false) ConfirmTransferReceiptRequest request,
            Authentication authentication) {
        return ApiResponse.ok(
                "Transfer receipt confirmed",
                transferService.confirmReceipt(id, request, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'TRANSFER_PROCESS','TRANSFER_SUBMIT')")
    public ApiResponse<AssetTransferResponse> cancel(
            @PathVariable Long id,
            @Valid @RequestBody TransferActionReasonRequest request,
            Authentication authentication) {
        return ApiResponse.ok(
                "Transfer cancelled",
                transferService.cancel(id, request.reason(), authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/{id}/report-problem")
    @PreAuthorize("@authz.hasAnyPermission(authentication, 'TRANSFER_RECEIPT_CONFIRM','TRANSFER_PROCESS')")
    public ApiResponse<AssetTransferResponse> reportProblem(
            @PathVariable Long id,
            @Valid @RequestBody TransferActionReasonRequest request,
            Authentication authentication) {
        return ApiResponse.ok(
                "Handover problem recorded",
                transferService.reportProblem(id, request.reason(), authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}/history")
    @PreAuthorize("@authz.hasPermission(authentication, 'TRANSFER_READ')")
    public ApiResponse<List<AssetTransferHistoryResponse>> getHistory(
            @PathVariable Long id,
            Authentication authentication) {
        return ApiResponse.ok(
                "Transfer history retrieved",
                transferService.getHistory(id, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

