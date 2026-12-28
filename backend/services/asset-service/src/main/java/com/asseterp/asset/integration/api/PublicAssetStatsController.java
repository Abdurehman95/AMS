package com.asseterp.asset.integration.api;

import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assetreturn.domain.AssetReturnStatus;
import com.asseterp.asset.assetreturn.persistence.AssetReturnRepository;
import com.asseterp.asset.disposal.domain.DisposalRequestStatus;
import com.asseterp.asset.disposal.persistence.AssetDisposalRequestRepository;
import com.asseterp.asset.software.domain.SoftwareRequestStatus;
import com.asseterp.asset.software.persistence.SoftwareRequestRepository;
import com.asseterp.asset.transfer.domain.TransferStatus;
import com.asseterp.asset.transfer.persistence.AssetTransferRequestRepository;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes strictly non-sensitive aggregate counts for the public landing page statistics section.
 * Never returns identifiers, employee records, department breakdowns, or request details.
 */
@RestController
@RequestMapping("/api/v1/public")
public class PublicAssetStatsController {

    private static final List<TransferStatus> PENDING_TRANSFER_STATUSES = List.of(
            TransferStatus.PENDING_APPROVAL,
            TransferStatus.APPROVED,
            TransferStatus.PROCESSED,
            TransferStatus.AWAITING_RECEIPT);

    private static final List<DisposalRequestStatus> PENDING_DISPOSAL_STATUSES = List.of(
            DisposalRequestStatus.PENDING_APPROVAL,
            DisposalRequestStatus.APPROVED);

    private static final List<SoftwareRequestStatus> TERMINAL_SOFTWARE_STATUSES = List.of(
            SoftwareRequestStatus.REJECTED,
            SoftwareRequestStatus.COMPLETED,
            SoftwareRequestStatus.CANCELLED);

    private final AssetRepository assetRepository;
    private final AssetTransferRequestRepository transferRequestRepository;
    private final AssetDisposalRequestRepository disposalRequestRepository;
    private final AssetReturnRepository assetReturnRepository;
    private final SoftwareRequestRepository softwareRequestRepository;

    public PublicAssetStatsController(
            AssetRepository assetRepository,
            AssetTransferRequestRepository transferRequestRepository,
            AssetDisposalRequestRepository disposalRequestRepository,
            AssetReturnRepository assetReturnRepository,
            SoftwareRequestRepository softwareRequestRepository) {
        this.assetRepository = assetRepository;
        this.transferRequestRepository = transferRequestRepository;
        this.disposalRequestRepository = disposalRequestRepository;
        this.assetReturnRepository = assetReturnRepository;
        this.softwareRequestRepository = softwareRequestRepository;
    }

    @GetMapping("/asset-statistics")
    public ResponseEntity<PublicAssetStatisticsResponse> getAssetStatistics() {
        long totalRegisteredAssets = assetRepository.count();
        long pendingTransfers = transferRequestRepository.countByStatusIn(PENDING_TRANSFER_STATUSES);
        long pendingDisposals = disposalRequestRepository.countByStatusIn(PENDING_DISPOSAL_STATUSES);
        long pendingReturns = assetReturnRepository.countByStatus(AssetReturnStatus.PENDING_CONFIRMATION);
        long pendingSoftwareRequests = softwareRequestRepository.countByStatusNotIn(TERMINAL_SOFTWARE_STATUSES);

        long pendingAssetRequests = pendingTransfers + pendingDisposals + pendingReturns + pendingSoftwareRequests;

        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(java.time.Duration.ofSeconds(15)).cachePublic())
                .body(new PublicAssetStatisticsResponse(totalRegisteredAssets, pendingAssetRequests));
    }

    public record PublicAssetStatisticsResponse(long totalRegisteredAssets, long pendingAssetRequests) {}
}

