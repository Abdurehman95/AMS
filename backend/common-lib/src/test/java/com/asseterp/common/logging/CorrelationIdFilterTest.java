package com.asseterp.common.logging;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class CorrelationIdFilterTest {

    private final CorrelationIdFilter filter = new CorrelationIdFilter();

    @Test
    void preservesValidCorrelationIdAndClearsMdcAfterRequest() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader(CorrelationIdHolder.HEADER_NAME, "req-abc-123");
        MockHttpServletResponse response = new MockHttpServletResponse();

        FilterChain chain = (req, res) -> assertThat(MDC.get(CorrelationIdHolder.MDC_KEY)).isEqualTo("req-abc-123");

        filter.doFilter(request, response, chain);

        assertThat(response.getHeader(CorrelationIdHolder.HEADER_NAME)).isEqualTo("req-abc-123");
        assertThat(MDC.get(CorrelationIdHolder.MDC_KEY)).isNull();
    }

    @Test
    void generatesUuidWhenCorrelationIdMissingOrUnsafe() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader(CorrelationIdHolder.HEADER_NAME, "bad\nheader");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(request, response, (req, res) -> {});

        String returned = response.getHeader(CorrelationIdHolder.HEADER_NAME);
        assertThat(returned).isNotBlank().isNotEqualTo("bad\nheader");
        assertThat(MDC.get(CorrelationIdHolder.MDC_KEY)).isNull();
    }
}

