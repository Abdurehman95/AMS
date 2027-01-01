package com.asseterp.reporting.integration;

import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ErrorCode;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * Queries asset-service and maintenance-service over REST; never accesses another service's database.
 */
@Component
public class ReportingIntegrationClient {

    private static final ParameterizedTypeReference<PageResponse<Map<String, Object>>> PAGE_MAP_TYPE =
            new ParameterizedTypeReference<>() {};
    private static final ParameterizedTypeReference<List<Map<String, Object>>> LIST_MAP_TYPE =
            new ParameterizedTypeReference<>() {};
    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    private final RestClient restClient;
    private final String assetServiceUrl;
    private final String maintenanceServiceUrl;

    public ReportingIntegrationClient(
            RestClient.Builder restClientBuilder,
            @Value("${asseterp.integration.asset-service-url:http://localhost:8081}") String assetServiceUrl,
            @Value("${asseterp.integration.maintenance-service-url:http://localhost:8082}") String maintenanceServiceUrl) {
        this.restClient = restClientBuilder.build();
        this.assetServiceUrl = assetServiceUrl;
        this.maintenanceServiceUrl = maintenanceServiceUrl;
    }

    public PageResponse<Map<String, Object>> fetchAssets(
            String status, String condition, Long categoryId, Long departmentId,
            LocalDate from, LocalDate to, Pageable pageable) {
        UriComponentsBuilder uri = UriComponentsBuilder
                .fromUriString(assetServiceUrl + "/internal/v1/reporting/assets")
                .queryParam("page", pageable.getPageNumber())
                .queryParam("size", pageable.getPageSize());
        appendSortParams(uri, pageable);
        addIfPresent(uri, "status", status);
        addIfPresent(uri, "condition", condition);
        addIfPresent(uri, "categoryId", categoryId);
        addIfPresent(uri, "departmentId", departmentId);
        addIfPresent(uri, "acquiredFrom", from);
        addIfPresent(uri, "acquiredTo", to);

        return executeGet(uri.toUriString(), PAGE_MAP_TYPE, "Asset Service");
    }

    public PageResponse<Map<String, Object>> fetchAssignments(Long departmentId, String status, Pageable pageable) {
        UriComponentsBuilder uri = UriComponentsBuilder
                .fromUriString(assetServiceUrl + "/internal/v1/reporting/assignments")
                .queryParam("page", pageable.getPageNumber())
                .queryParam("size", pageable.getPageSize());
        appendSortParams(uri, pageable);
        addIfPresent(uri, "departmentId", departmentId);
        addIfPresent(uri, "status", status);

        return executeGet(uri.toUriString(), PAGE_MAP_TYPE, "Asset Service");
    }

    public PageResponse<Map<String, Object>> fetchTransfers(String status, Pageable pageable) {
        UriComponentsBuilder uri = UriComponentsBuilder
                .fromUriString(assetServiceUrl + "/internal/v1/reporting/transfers")
                .queryParam("page", pageable.getPageNumber())
                .queryParam("size", pageable.getPageSize());
        appendSortParams(uri, pageable);
        addIfPresent(uri, "status", status);

        return executeGet(uri.toUriString(), PAGE_MAP_TYPE, "Asset Service");
    }

    public PageResponse<Map<String, Object>> fetchDisposals(LocalDate from, LocalDate to, Pageable pageable) {
        UriComponentsBuilder uri = UriComponentsBuilder
                .fromUriString(assetServiceUrl + "/internal/v1/reporting/disposals")
                .queryParam("page", pageable.getPageNumber())
                .queryParam("size", pageable.getPageSize());
        appendSortParams(uri, pageable);
        addIfPresent(uri, "fromDate", from);
        addIfPresent(uri, "toDate", to);

        return executeGet(uri.toUriString(), PAGE_MAP_TYPE, "Asset Service");
    }

    public Map<String, Object> fetchAssetSummary(Long assetId) {
        return executeGet(
                assetServiceUrl + "/internal/v1/assets/" + assetId + "/summary",
                MAP_TYPE,
                "Asset Service");
    }

    public List<Map<String, Object>> fetchAssetLifecycle(Long assetId) {
        return executeGet(
                assetServiceUrl + "/internal/v1/assets/" + assetId + "/history",
                LIST_MAP_TYPE,
                "Asset Service");
    }

    public PageResponse<Map<String, Object>> fetchMaintenance(
            Long assetId, String status, String priority, Pageable pageable) {
        UriComponentsBuilder uri = UriComponentsBuilder
                .fromUriString(maintenanceServiceUrl + "/internal/v1/reporting/maintenance")
                .queryParam("page", pageable.getPageNumber())
                .queryParam("size", pageable.getPageSize());
        appendSortParams(uri, pageable);
        addIfPresent(uri, "assetId", assetId);
        addIfPresent(uri, "status", status);
        addIfPresent(uri, "priority", priority);

        return executeGet(uri.toUriString(), PAGE_MAP_TYPE, "Maintenance Service");
    }

    public List<Map<String, Object>> fetchMaintenanceHistory(Long assetId) {
        return executeGet(
                maintenanceServiceUrl + "/internal/v1/reporting/maintenance/history/" + assetId,
                LIST_MAP_TYPE,
                "Maintenance Service");
    }

    public PageResponse<Map<String, Object>> fetchSoftwareLicenses(
            String status, String licenseType, Pageable pageable) {
        UriComponentsBuilder uri = UriComponentsBuilder
                .fromUriString(assetServiceUrl + "/internal/v1/reporting/software-licenses")
                .queryParam("page", pageable.getPageNumber())
                .queryParam("size", pageable.getPageSize());
        appendSortParams(uri, pageable);
        addIfPresent(uri, "status", status);
        addIfPresent(uri, "licenseType", licenseType);

        return executeGet(uri.toUriString(), PAGE_MAP_TYPE, "Asset Service");
    }

    public List<Map<String, Object>> fetchSoftwareExpirations(int days) {
        UriComponentsBuilder uri = UriComponentsBuilder
                .fromUriString(assetServiceUrl + "/internal/v1/reporting/software-expirations")
                .queryParam("days", days);
        return executeGet(uri.toUriString(), LIST_MAP_TYPE, "Asset Service");
    }

    public Map<String, Object> fetchSoftwareSummary() {
        return executeGet(
                assetServiceUrl + "/internal/v1/reporting/software-summary",
                MAP_TYPE,
                "Asset Service");
    }

    public <T> T executeGetWithContext(
            String url,
            ParameterizedTypeReference<T> typeRef,
            String serviceLabel,
            String bearerToken,
            String correlationId) {
        try {
            return restClient.get()
                    .uri(url)
                    .headers(headers -> applyAuthAndCorrelation(headers, bearerToken, correlationId))
                    .retrieve()
                    .body(typeRef);
        } catch (org.springframework.web.client.HttpClientErrorException.BadRequest ex) {
            throw new BusinessRuleException(
                    "INVALID_REPORT_FILTER",
                    HttpStatus.BAD_REQUEST,
                    serviceLabel + " rejected the report query parameters.");
        } catch (org.springframework.web.client.HttpClientErrorException.NotFound ex) {
            throw new com.asseterp.common.error.ResourceNotFoundException(
                    "Requested resource was not found in " + serviceLabel + ".");
        } catch (org.springframework.web.client.HttpClientErrorException.Forbidden ex) {
            throw new com.asseterp.common.error.ForbiddenOperationException(
                    "Access denied by " + serviceLabel + ".");
        } catch (Exception ex) {
            throw new BusinessRuleException(
                    ErrorCode.SERVICE_UNAVAILABLE.name(),
                    HttpStatus.SERVICE_UNAVAILABLE,
                    serviceLabel + " is currently unavailable for reporting.");
        }
    }

    public PageResponse<Map<String, Object>> fetchCountOnly(
            String path, String serviceLabel, String bearerToken, String correlationId) {
        String base = "Maintenance Service".equals(serviceLabel) ? maintenanceServiceUrl : assetServiceUrl;
        String url = UriComponentsBuilder.fromUriString(base + path)
                .queryParam("page", 0)
                .queryParam("size", 1)
                .toUriString();
        return executeGetWithContext(url, PAGE_MAP_TYPE, serviceLabel, bearerToken, correlationId);
    }

    private <T> T executeGet(String url, ParameterizedTypeReference<T> typeRef, String serviceLabel) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String token = SecuritySubjectUtils.extractTokenValue(auth);
        String correlationId = CorrelationIdHolder.getCurrentCorrelationId();
        return executeGetWithContext(url, typeRef, serviceLabel, token, correlationId);
    }

    private void appendSortParams(UriComponentsBuilder uri, Pageable pageable) {
        if (pageable != null && pageable.getSort().isSorted()) {
            pageable.getSort().forEach(order ->
                    uri.queryParam("sort", order.getProperty() + "," + order.getDirection().name().toLowerCase(java.util.Locale.ROOT)));
        }
    }

    private void applyAuthAndCorrelation(HttpHeaders headers, String token, String correlationId) {
        if (token != null && !token.isBlank()) {
            headers.setBearerAuth(token);
        }
        if (correlationId != null && !correlationId.isBlank()) {
            headers.set(CorrelationIdHolder.HEADER_NAME, correlationId);
        }
    }

    private static void addIfPresent(UriComponentsBuilder builder, String name, Object value) {
        if (value != null && !String.valueOf(value).isBlank()) {
            builder.queryParam(name, value);
        }
    }
}

