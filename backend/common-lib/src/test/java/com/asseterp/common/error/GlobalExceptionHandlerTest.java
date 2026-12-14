package com.asseterp.common.error;

import static org.assertj.core.api.Assertions.assertThat;

import com.asseterp.common.logging.CorrelationIdHolder;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.http.ProblemDetail;
import org.springframework.mock.web.MockHttpServletRequest;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @AfterEach
    void cleanup() {
        MDC.clear();
    }

    @Test
    void domainConflictProducesProblemDetailWithErrorCodeAndCorrelationId() {
        MDC.put(CorrelationIdHolder.MDC_KEY, "corr-42");
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/assets");

        ProblemDetail detail = handler.handleAssetErpException(
                new ResourceConflictException("ASSET_TAG_EXISTS", "Asset tag already exists."), request);

        assertThat(detail.getStatus()).isEqualTo(409);
        assertThat(detail.getProperties()).containsEntry("errorCode", "ASSET_TAG_EXISTS");
        assertThat(detail.getProperties()).containsEntry("correlationId", "corr-42");
    }

    @Test
    void unexpectedExceptionDoesNotLeakInternalMessage() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/assets");

        ProblemDetail detail = handler.handleUnexpected(
                new RuntimeException("SQL SELECT * FROM secret_table failed"), request);

        assertThat(detail.getStatus()).isEqualTo(500);
        assertThat(detail.getDetail()).isEqualTo("An unexpected error occurred.");
        assertThat(detail.getDetail()).doesNotContain("secret_table");
        assertThat(detail.getProperties()).containsEntry("errorCode", "INTERNAL_ERROR");
    }
}

