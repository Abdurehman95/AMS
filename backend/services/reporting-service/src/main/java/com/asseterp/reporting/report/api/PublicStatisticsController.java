package com.asseterp.reporting.report.api;

import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ErrorCode;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;

/**
 * Public aggregate platform statistics endpoint for the Assetra landing page.
 * Exposes ONLY the three approved non-sensitive counts aggregated over REST from
 * asset-service and maintenance-service; fails honestly with 503 if either upstream
 * is unavailable (never returns fabricated numbers).
 */
@RestController
@RequestMapping("/api/v1/public")
public class PublicStatisticsController {

    private final RestClient restClient;
    private final String assetServiceUrl;
    private final String maintenanceServiceUrl;

    public PublicStatisticsController(
            RestClient.Builder restClientBuilder,
            @Value("${asseterp.integration.asset-service-url:http://localhost:8081}") String assetServiceUrl,
            @Value("${asseterp.integration.maintenance-service-url:http://localhost:8082}") String maintenanceServiceUrl) {
        this.restClient = restClientBuilder.build();
        this.assetServiceUrl = assetServiceUrl;
        this.maintenanceServiceUrl = maintenanceServiceUrl;
    }

    @GetMapping("/statistics")
    public ResponseEntity<PublicStatisticsResponse> getPublicStatistics() {
        AssetStatsPayload assetStats = fetchAggregate(
                assetServiceUrl + "/api/v1/public/asset-statistics",
                AssetStatsPayload.class,
                "Asset Service");
        MaintenanceStatsPayload maintenanceStats = fetchAggregate(
                maintenanceServiceUrl + "/api/v1/public/maintenance-statistics",
                MaintenanceStatsPayload.class,
                "Maintenance Service");

        long totalRegisteredAssets = Math.max(0L, assetStats.totalRegisteredAssets());
        long completedMaintenanceCases = Math.max(0L, maintenanceStats.completedMaintenanceCases());
        long pendingRequests = Math.max(0L, assetStats.pendingAssetRequests())
                + Math.max(0L, maintenanceStats.pendingMaintenanceRequests());

        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofSeconds(15)).cachePublic())
                .body(new PublicStatisticsResponse(
                        totalRegisteredAssets,
                        completedMaintenanceCases,
                        pendingRequests));
    }

    private <T> T fetchAggregate(String url, Class<T> responseType, String serviceLabel) {
        try {
            T body = restClient.get()
                    .uri(url)
                    .retrieve()
                    .body(responseType);
            if (body == null) {
                throw new BusinessRuleException(
                        ErrorCode.SERVICE_UNAVAILABLE.name(),
                        HttpStatus.SERVICE_UNAVAILABLE,
                        serviceLabel + " returned an empty statistics response.");
            }
            return body;
        } catch (BusinessRuleException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new BusinessRuleException(
                    ErrorCode.SERVICE_UNAVAILABLE.name(),
                    HttpStatus.SERVICE_UNAVAILABLE,
                    serviceLabel + " statistics are currently unavailable.");
        }
    }

    public record PublicStatisticsResponse(
            long totalRegisteredAssets,
            long completedMaintenanceCases,
            long pendingRequests) {}

    public record AssetStatsPayload(long totalRegisteredAssets, long pendingAssetRequests) {}

    public record MaintenanceStatsPayload(long completedMaintenanceCases, long pendingMaintenanceRequests) {}
}

