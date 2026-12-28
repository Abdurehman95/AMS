package com.asseterp.asset.integration.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assetreturn.domain.AssetReturnStatus;
import com.asseterp.asset.assetreturn.persistence.AssetReturnRepository;
import com.asseterp.asset.disposal.persistence.AssetDisposalRequestRepository;
import com.asseterp.asset.software.persistence.SoftwareRequestRepository;
import com.asseterp.asset.transfer.persistence.AssetTransferRequestRepository;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class PublicAssetStatsControllerTest {

    @Test
    void returnsOnlyAggregateCounts() {
        AssetRepository assetRepo = mock(AssetRepository.class);
        AssetTransferRequestRepository transferRepo = mock(AssetTransferRequestRepository.class);
        AssetDisposalRequestRepository disposalRepo = mock(AssetDisposalRequestRepository.class);
        AssetReturnRepository returnRepo = mock(AssetReturnRepository.class);
        SoftwareRequestRepository softwareRepo = mock(SoftwareRequestRepository.class);

        when(assetRepo.count()).thenReturn(125L);
        when(transferRepo.countByStatusIn(any())).thenReturn(3L);
        when(disposalRepo.countByStatusIn(any())).thenReturn(2L);
        when(returnRepo.countByStatus(AssetReturnStatus.PENDING_CONFIRMATION)).thenReturn(1L);
        when(softwareRepo.countByStatusNotIn(any())).thenReturn(4L);

        PublicAssetStatsController controller = new PublicAssetStatsController(
                assetRepo, transferRepo, disposalRepo, returnRepo, softwareRepo);

        var response = controller.getAssetStatistics();
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().totalRegisteredAssets()).isEqualTo(125L);
        assertThat(response.getBody().pendingAssetRequests()).isEqualTo(10L);
    }
}

