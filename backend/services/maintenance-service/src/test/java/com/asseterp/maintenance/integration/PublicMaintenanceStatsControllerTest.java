package com.asseterp.maintenance.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.asseterp.maintenance.request.persistence.MaintenanceRequestRepository;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class PublicMaintenanceStatsControllerTest {

    @Test
    void returnsOnlyAggregateMaintenanceCounts() {
        MaintenanceRequestRepository repo = mock(MaintenanceRequestRepository.class);
        when(repo.countByStatusIn(any())).thenReturn(42L);
        when(repo.countByStatusNotIn(any())).thenReturn(7L);

        PublicMaintenanceStatsController controller = new PublicMaintenanceStatsController(repo);
        var response = controller.getMaintenanceStatistics();

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().completedMaintenanceCases()).isEqualTo(42L);
        assertThat(response.getBody().pendingMaintenanceRequests()).isEqualTo(7L);
    }
}

