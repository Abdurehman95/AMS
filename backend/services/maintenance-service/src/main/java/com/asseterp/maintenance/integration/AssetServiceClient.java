package com.asseterp.maintenance.integration;

import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ErrorCode;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

/**
 * REST integration client communicating with asset-service over documented internal contracts.
 */
@Component
public class AssetServiceClient {

    private final RestClient restClient;
    private final String assetServiceUrl;

    public AssetServiceClient(
            RestClient.Builder restClientBuilder,
            @Value("${asseterp.integration.asset-service-url:http://localhost:8081}") String assetServiceUrl) {
        this.restClient = restClientBuilder.build();
        this.assetServiceUrl = assetServiceUrl;
    }

    public AssetEligibilityResponse checkMaintenanceEligibility(Long assetId) {
        try {
            return restClient.get()
                    .uri(assetServiceUrl + "/internal/v1/assets/{assetId}/eligibility?operation=MAINTENANCE", assetId)
                    .headers(this::propagateAuthAndCorrelation)
                    .retrieve()
                    .body(AssetEligibilityResponse.class);
        } catch (HttpClientErrorException.NotFound ex) {
            throw new ResourceNotFoundException("Asset not found in Asset Service: " + assetId);
        } catch (HttpClientErrorException.Conflict ex) {
            throw new ResourceConflictException("ASSET_NOT_ELIGIBLE", "Asset is not eligible for maintenance.");
        } catch (HttpClientErrorException ex) {
            throw new BusinessRuleException(
                    ErrorCode.SERVICE_UNAVAILABLE.name(),
                    HttpStatus.BAD_GATEWAY,
                    "Asset Service returned error status: " + ex.getStatusCode().value());
        } catch (Exception ex) {
            throw new BusinessRuleException(
                    ErrorCode.SERVICE_UNAVAILABLE.name(),
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Asset Service is currently unavailable.");
        }
    }

    public void transitionAssetStatus(
            Long assetId,
            String targetStatus,
            String newCondition,
            String reason,
            String sourceReference) {
        String normalizedCondition = newCondition != null && !newCondition.isBlank()
                ? newCondition.trim().toUpperCase(java.util.Locale.ROOT)
                : null;
        String safeReason = reason != null && reason.trim().length() > 500
                ? reason.trim().substring(0, 500)
                : reason;
        AssetStatusTransitionRequest body = new AssetStatusTransitionRequest(
                targetStatus, normalizedCondition, safeReason, sourceReference);
        try {
            restClient.post()
                    .uri(assetServiceUrl + "/internal/v1/assets/{assetId}/status-transitions", assetId)
                    .headers(this::propagateAuthAndCorrelation)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();
        } catch (HttpClientErrorException.NotFound ex) {
            throw new ResourceNotFoundException("Asset not found in Asset Service: " + assetId);
        } catch (HttpClientErrorException.Conflict ex) {
            throw new ResourceConflictException(
                    "ASSET_STATUS_CONFLICT",
                    "Asset status transition to " + targetStatus + " was rejected by Asset Service.");
        } catch (HttpClientErrorException.BadRequest ex) {
            throw new BusinessRuleException(
                    "ASSET_TRANSITION_INVALID",
                    HttpStatus.BAD_REQUEST,
                    "Asset Service rejected transition payload for asset " + assetId + ".");
        } catch (HttpClientErrorException.Forbidden ex) {
            throw new com.asseterp.common.error.ForbiddenOperationException(
                    "ASSET_TRANSITION_FORBIDDEN",
                    "Caller is not authorized to transition asset status in Asset Service.");
        } catch (Exception ex) {
            throw new BusinessRuleException(
                    ErrorCode.SERVICE_UNAVAILABLE.name(),
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Failed to update asset status via Asset Service.");
        }
    }

    public List<TechnicianAccountResponse> listTechnicians(boolean activeOnly) {
        try {
            TechnicianAccountResponse[] result = restClient.get()
                    .uri(assetServiceUrl + "/internal/v1/assets/technicians?activeOnly={activeOnly}", activeOnly)
                    .headers(this::propagateAuthAndCorrelation)
                    .retrieve()
                    .body(TechnicianAccountResponse[].class);
            return result != null ? Arrays.asList(result) : List.of();
        } catch (HttpClientErrorException ex) {
            throw new BusinessRuleException(
                    ErrorCode.SERVICE_UNAVAILABLE.name(),
                    HttpStatus.BAD_GATEWAY,
                    "Asset Service returned error status while listing technicians: " + ex.getStatusCode().value());
        } catch (Exception ex) {
            throw new BusinessRuleException(
                    ErrorCode.SERVICE_UNAVAILABLE.name(),
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Unable to retrieve technicians from Asset Service.");
        }
    }

    public List<LocationSummaryResponse> listLocations(boolean activeOnly) {
        try {
            LocationSummaryResponse[] result = restClient.get()
                    .uri(assetServiceUrl + "/internal/v1/assets/locations?activeOnly={activeOnly}", activeOnly)
                    .headers(this::propagateAuthAndCorrelation)
                    .retrieve()
                    .body(LocationSummaryResponse[].class);
            return result != null ? Arrays.asList(result) : List.of();
        } catch (HttpClientErrorException ex) {
            throw new BusinessRuleException(
                    ErrorCode.SERVICE_UNAVAILABLE.name(),
                    HttpStatus.BAD_GATEWAY,
                    "Asset Service returned error status while listing locations: " + ex.getStatusCode().value());
        } catch (Exception ex) {
            throw new BusinessRuleException(
                    ErrorCode.SERVICE_UNAVAILABLE.name(),
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Unable to retrieve locations from Asset Service.");
        }
    }

    private void propagateAuthAndCorrelation(HttpHeaders headers) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String token = SecuritySubjectUtils.extractTokenValue(auth);
        if (token != null && !token.isBlank()) {
            headers.setBearerAuth(token);
        }
        String correlationId = CorrelationIdHolder.getCurrentCorrelationId();
        if (correlationId != null && !correlationId.isBlank()) {
            headers.set(CorrelationIdHolder.HEADER_NAME, correlationId);
        }
    }

    public record AssetEligibilityResponse(
            Long assetId,
            String assetTag,
            String name,
            String status,
            String condition,
            boolean eligible,
            String reason,
            Long currentDepartmentId,
            String currentDepartmentCode,
            String currentCustodianSubjectId
    ) {
    }

    public record AssetStatusTransitionRequest(
            String targetStatus,
            String newCondition,
            String reason,
            String sourceReference
    ) {
    }

    public record AssetStatusTransitionResponse(
            Long assetId,
            String previousStatus,
            String currentStatus,
            String sourceReference,
            Instant changedAt
    ) {
    }

    public record TechnicianAccountResponse(
            String keycloakUserId,
            String username,
            String fullName,
            String email,
            String status,
            Long departmentId,
            String departmentCode,
            String departmentName
    ) {
    }

    public record LocationSummaryResponse(
            Long id,
            String code,
            String name,
            String address,
            boolean active
    ) {
    }
}

