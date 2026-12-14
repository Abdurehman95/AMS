package com.asseterp.common.pagination;

import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ErrorCode;
import java.util.Set;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;

/**
 * Validates pagination bounds and enforces an explicit allow-list of sort fields.
 */
public final class PageableValidator {

    public static final int MAX_PAGE_SIZE = 100;
    public static final int DEFAULT_PAGE_SIZE = 20;

    private PageableValidator() {
    }

    public static Pageable validate(Pageable pageable, Set<String> allowedSortFields, Sort defaultSort) {
        int page = pageable.isPaged() ? pageable.getPageNumber() : 0;
        int size = pageable.isPaged() ? pageable.getPageSize() : DEFAULT_PAGE_SIZE;

        if (page < 0) {
            throw new BusinessRuleException(
                    ErrorCode.VALIDATION_ERROR.name(),
                    HttpStatus.BAD_REQUEST,
                    "Page index must not be negative.");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new BusinessRuleException(
                    ErrorCode.VALIDATION_ERROR.name(),
                    HttpStatus.BAD_REQUEST,
                    "Page size must be between 1 and " + MAX_PAGE_SIZE + ".");
        }

        Sort requestedSort = pageable.getSort();
        if (requestedSort.isUnsorted()) {
            return PageRequest.of(page, size, defaultSort);
        }

        for (Sort.Order order : requestedSort) {
            if (!allowedSortFields.contains(order.getProperty())) {
                throw new BusinessRuleException(
                        ErrorCode.VALIDATION_ERROR.name(),
                        HttpStatus.BAD_REQUEST,
                        "Unsupported sort field: " + order.getProperty());
            }
        }
        return PageRequest.of(page, size, requestedSort);
    }
}

