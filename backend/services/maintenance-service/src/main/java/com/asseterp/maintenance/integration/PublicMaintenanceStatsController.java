package com.asseterp.maintenance.integration;

import com.asseterp.maintenance.request.domain.MaintenanceStatus;
import com.asseterp.maintenance.request.persistence.MaintenanceRequestRepository;
import java.time.Duration;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes strictly non-sensitive aggregate maintenance counts for the public landing page statistics section.
 * Never returns ticket references, asset identifiers, technicians, or descriptions.
 */
@RestController
@RequestMapping("/api/v1/public")
public class PublicMaintenanceStatsController {

    private static final List<MaintenanceStatus> COMPLETED_STATUSES = List.of(
            MaintenanceStatus.COMPLETED,
            MaintenanceStatus.CLOSED);

    private static final List<MaintenanceStatus> TERMINAL_STATUSES = List.of(
            MaintenanceStatus.COMPLETED,
            MaintenanceStatus.CLOSED,
            MaintenanceStatus.CANCELLED);

    private final MaintenanceRequestRepository maintenanceRequestRepository;

    public PublicMaintenanceStatsController(MaintenanceRequestRepository maintenanceRequestRepository) {
        this.maintenanceRequestRepository = maintenanceRequestRepository;
    }

    @GetMapping("/maintenance-statistics")
    public ResponseEntity<PublicMaintenanceStatisticsResponse> getMaintenanceStatistics() {
        long completedMaintenanceCases = maintenanceRequestRepository.countByStatusIn(COMPLETED_STATUSES);
        long pendingMaintenanceRequests = maintenanceRequestRepository.countByStatusNotIn(TERMINAL_STATUSES);

        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofSeconds(15)).cachePublic())
                .body(new PublicMaintenanceStatisticsResponse(completedMaintenanceCases, pendingMaintenanceRequests));
    }

    public record PublicMaintenanceStatisticsResponse(
            long completedMaintenanceCases,
            long pendingMaintenanceRequests) {}
}

