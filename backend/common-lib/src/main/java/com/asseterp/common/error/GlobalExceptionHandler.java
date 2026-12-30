package com.asseterp.common.error;

import com.asseterp.common.logging.CorrelationIdHolder;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import java.net.URI;
import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * Centralized ProblemDetail exception handler shared by MVC microservices.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(AssetErpException.class)
    public ProblemDetail handleAssetErpException(AssetErpException ex, HttpServletRequest request) {
        ProblemDetail problem = baseProblem(ex.getStatus(), ex.getStatus().getReasonPhrase(),
                ex.getMessage(), ex.getErrorCode(), request);
        ex.getProperties().forEach(problem::setProperty);
        return problem;
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail handleValidation(MethodArgumentNotValidException ex, HttpServletRequest request) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        for (FieldError err : ex.getBindingResult().getFieldErrors()) {
            fieldErrors.putIfAbsent(err.getField(), err.getDefaultMessage());
        }
        ProblemDetail problem = baseProblem(
                HttpStatus.BAD_REQUEST,
                "Validation failed",
                "One or more request fields are invalid.",
                ErrorCode.VALIDATION_ERROR.name(),
                request);
        problem.setProperty("fieldErrors", fieldErrors);
        return problem;
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ProblemDetail handleConstraintViolation(ConstraintViolationException ex, HttpServletRequest request) {
        Map<String, String> violations = new LinkedHashMap<>();
        ex.getConstraintViolations().forEach(v ->
                violations.putIfAbsent(v.getPropertyPath().toString(), v.getMessage()));
        ProblemDetail problem = baseProblem(
                HttpStatus.BAD_REQUEST,
                "Constraint violation",
                "Request parameters failed validation.",
                ErrorCode.VALIDATION_ERROR.name(),
                request);
        problem.setProperty("fieldErrors", violations);
        return problem;
    }

    @ExceptionHandler({
            HttpMessageNotReadableException.class,
            MethodArgumentTypeMismatchException.class,
            MissingServletRequestParameterException.class,
            MissingServletRequestPartException.class,
            IllegalArgumentException.class
    })
    public ProblemDetail handleBadRequest(Exception ex, HttpServletRequest request) {
        return baseProblem(
                HttpStatus.BAD_REQUEST,
                "Invalid request",
                "The request payload or parameter format is invalid.",
                ErrorCode.VALIDATION_ERROR.name(),
                request);
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ProblemDetail handleUnsupportedMediaType(HttpMediaTypeNotSupportedException ex, HttpServletRequest request) {
        return baseProblem(
                HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                "Unsupported media type",
                "The request content type is not supported.",
                "UNSUPPORTED_MEDIA_TYPE",
                request);
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ProblemDetail handleMaxUploadSize(MaxUploadSizeExceededException ex, HttpServletRequest request) {
        return baseProblem(
                HttpStatus.PAYLOAD_TOO_LARGE,
                "File too large",
                "The uploaded file exceeds the maximum permitted size.",
                "PAYLOAD_TOO_LARGE",
                request);
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ProblemDetail handleNoResourceFound(NoResourceFoundException ex, HttpServletRequest request) {
        return baseProblem(
                HttpStatus.NOT_FOUND,
                "Resource not found",
                "The requested endpoint or resource was not found.",
                ErrorCode.RESOURCE_NOT_FOUND.name(),
                request);
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ProblemDetail handleMethodNotAllowed(HttpRequestMethodNotSupportedException ex, HttpServletRequest request) {
        return baseProblem(
                HttpStatus.METHOD_NOT_ALLOWED,
                "Method not allowed",
                "HTTP method " + ex.getMethod() + " is not supported on this endpoint.",
                ErrorCode.METHOD_NOT_ALLOWED.name(),
                request);
    }

    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    public ProblemDetail handleOptimisticLock(ObjectOptimisticLockingFailureException ex, HttpServletRequest request) {
        return baseProblem(
                HttpStatus.CONFLICT,
                "Concurrent modification conflict",
                "The record was modified by another request. Reload and retry.",
                ErrorCode.RESOURCE_CONFLICT.name(),
                request);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ProblemDetail handleDataIntegrity(DataIntegrityViolationException ex, HttpServletRequest request) {
        log.warn("Data integrity violation on path={} correlationId={}",
                request.getRequestURI(), CorrelationIdHolder.getCurrentCorrelationId(), ex);
        return baseProblem(
                HttpStatus.CONFLICT,
                "Data conflict",
                "The operation conflicts with an existing record or database constraint.",
                ErrorCode.RESOURCE_CONFLICT.name(),
                request);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ProblemDetail handleAccessDenied(AccessDeniedException ex, HttpServletRequest request) {
        return baseProblem(
                HttpStatus.FORBIDDEN,
                "Access denied",
                "You do not have permission to perform this operation.",
                ErrorCode.ACCESS_DENIED.name(),
                request);
    }

    @ExceptionHandler(AuthenticationException.class)
    public ProblemDetail handleAuthentication(AuthenticationException ex, HttpServletRequest request) {
        return baseProblem(
                HttpStatus.UNAUTHORIZED,
                "Authentication required",
                "Authentication is required to access this resource.",
                ErrorCode.UNAUTHENTICATED.name(),
                request);
    }

    @ExceptionHandler(Exception.class)
    public ProblemDetail handleUnexpected(Exception ex, HttpServletRequest request) {
        String correlationId = CorrelationIdHolder.getCurrentCorrelationId();
        log.error("Unhandled exception on path={} correlationId={}", request.getRequestURI(), correlationId, ex);
        return baseProblem(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Internal server error",
                "An unexpected error occurred.",
                ErrorCode.INTERNAL_ERROR.name(),
                request);
    }

    private ProblemDetail baseProblem(
            HttpStatus status,
            String title,
            String detail,
            String errorCode,
            HttpServletRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setTitle(title);
        if (request != null) {
            problem.setInstance(URI.create(request.getRequestURI()));
        }
        problem.setProperty("errorCode", errorCode);
        String correlationId = CorrelationIdHolder.getCurrentCorrelationId();
        if (correlationId != null) {
            problem.setProperty("correlationId", correlationId);
        }
        return problem;
    }
}

