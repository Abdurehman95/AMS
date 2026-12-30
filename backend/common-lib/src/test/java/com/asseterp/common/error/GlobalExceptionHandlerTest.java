package com.asseterp.common.error;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.asseterp.common.logging.CorrelationIdHolder;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import jakarta.validation.Path;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.mock.http.MockHttpInputMessage;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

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
    void validationErrorsReturn400WithFieldErrors() {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/departments");
        BeanPropertyBindingResult binding = new BeanPropertyBindingResult(new Object(), "req");
        binding.addError(new FieldError("req", "code", "must not be blank"));
        MethodArgumentNotValidException ex = mock(MethodArgumentNotValidException.class);
        when(ex.getBindingResult()).thenReturn(binding);

        ProblemDetail detail = handler.handleValidation(ex, request);

        assertThat(detail.getStatus()).isEqualTo(400);
        assertThat(detail.getProperties()).containsEntry("errorCode", "VALIDATION_ERROR");
        assertThat(detail.getProperties().get("fieldErrors")).isInstanceOf(java.util.Map.class);
    }

    @Test
    @SuppressWarnings("unchecked")
    void constraintViolationReturns400WithViolations() {
        ConstraintViolation<Object> v = mock(ConstraintViolation.class);
        Path path = mock(Path.class);
        when(path.toString()).thenReturn("size");
        when(v.getPropertyPath()).thenReturn(path);
        when(v.getMessage()).thenReturn("must be less than or equal to 100");
        ProblemDetail detail = handler.handleConstraintViolation(
                new ConstraintViolationException(Set.of(v)),
                new MockHttpServletRequest("GET", "/api/v1/assets"));

        assertThat(detail.getStatus()).isEqualTo(400);
        assertThat(detail.getProperties()).containsEntry("errorCode", "VALIDATION_ERROR");
    }

    @Test
    void badRequestExceptionsReturn400() {
        MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/v1/assets");

        assertThat(handler.handleBadRequest(
                new HttpMessageNotReadableException("bad json", new MockHttpInputMessage(new byte[0])), req).getStatus())
                .isEqualTo(400);
        assertThat(handler.handleBadRequest(
                new MissingServletRequestParameterException("status", "String"), req).getStatus())
                .isEqualTo(400);
        assertThat(handler.handleBadRequest(
                new MissingServletRequestPartException("file"), req).getStatus())
                .isEqualTo(400);
        assertThat(handler.handleBadRequest(new IllegalArgumentException("bad enum"), req).getStatus())
                .isEqualTo(400);
    }

    @Test
    void unsupportedMediaTypeMaxUploadSizeAndNoResourceFoundReturn4xx() {
        MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/v1/assets");

        assertThat(handler.handleUnsupportedMediaType(
                new HttpMediaTypeNotSupportedException(MediaType.TEXT_PLAIN, List.of(MediaType.APPLICATION_JSON)), req)
                .getStatus()).isEqualTo(415);
        assertThat(handler.handleMaxUploadSize(new MaxUploadSizeExceededException(1024), req).getStatus())
                .isEqualTo(413);
        ProblemDetail notFound = handler.handleNoResourceFound(
                new NoResourceFoundException(HttpMethod.GET, "/api/v1/nope", "nope"), req);
        assertThat(notFound.getStatus()).isEqualTo(404);
        assertThat(notFound.getProperties()).containsEntry("errorCode", "RESOURCE_NOT_FOUND");
    }

    @Test
    void methodNotAllowedConflictsSecurityAndUnexpectedReturnExpectedStatuses() {
        MockHttpServletRequest req = new MockHttpServletRequest("DELETE", "/api/v1/audit/logs/1");

        assertThat(handler.handleMethodNotAllowed(
                new HttpRequestMethodNotSupportedException("DELETE"), req).getStatus()).isEqualTo(405);
        assertThat(handler.handleOptimisticLock(
                new ObjectOptimisticLockingFailureException(Object.class, 1L), req).getStatus()).isEqualTo(409);
        assertThat(handler.handleDataIntegrity(
                new DataIntegrityViolationException("duplicate key"), req).getStatus()).isEqualTo(409);
        assertThat(handler.handleAccessDenied(new AccessDeniedException("denied"), req).getStatus()).isEqualTo(403);
        assertThat(handler.handleAuthentication(new BadCredentialsException("bad"), req).getStatus()).isEqualTo(401);

        ProblemDetail unexpected = handler.handleUnexpected(
                new RuntimeException("SQL SELECT * FROM secret_table failed"), req);
        assertThat(unexpected.getStatus()).isEqualTo(500);
        assertThat(unexpected.getDetail()).isEqualTo("An unexpected error occurred.");
        assertThat(unexpected.getDetail()).doesNotContain("secret_table");
        assertThat(unexpected.getProperties()).containsEntry("errorCode", "INTERNAL_ERROR");
    }
}
