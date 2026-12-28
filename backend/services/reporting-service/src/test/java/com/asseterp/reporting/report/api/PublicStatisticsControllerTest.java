package com.asseterp.reporting.report.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.asseterp.common.error.BusinessRuleException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class PublicStatisticsControllerTest {

    @Test
    void aggregatesOnlyThreePublicMetrics() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        server.expect(requestTo("http://asset-service:8081/api/v1/public/asset-statistics"))
                .andRespond(withSuccess(
                        "{\"totalRegisteredAssets\":13,\"pendingAssetRequests\":4}",
                        MediaType.APPLICATION_JSON));
        server.expect(requestTo("http://maintenance-service:8082/api/v1/public/maintenance-statistics"))
                .andRespond(withSuccess(
                        "{\"completedMaintenanceCases\":3,\"pendingMaintenanceRequests\":5}",
                        MediaType.APPLICATION_JSON));

        PublicStatisticsController controller = new PublicStatisticsController(
                builder, "http://asset-service:8081", "http://maintenance-service:8082");

        var response = controller.getPublicStatistics();
        server.verify();

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().totalRegisteredAssets()).isEqualTo(13L);
        assertThat(response.getBody().completedMaintenanceCases()).isEqualTo(3L);
        assertThat(response.getBody().pendingRequests()).isEqualTo(9L);
    }

    @Test
    void failsHonestlyWhenUpstreamUnavailable() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        server.expect(requestTo("http://asset-service:8081/api/v1/public/asset-statistics"))
                .andRespond(withServerError());

        PublicStatisticsController controller = new PublicStatisticsController(
                builder, "http://asset-service:8081", "http://maintenance-service:8082");

        assertThatThrownBy(controller::getPublicStatistics)
                .isInstanceOf(BusinessRuleException.class)
                .extracting("status")
                .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
    }
}

