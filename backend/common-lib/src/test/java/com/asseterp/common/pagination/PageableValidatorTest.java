package com.asseterp.common.pagination;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.asseterp.common.error.BusinessRuleException;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

class PageableValidatorTest {

    private static final Set<String> ALLOWED = Set.of("createdAt", "id", "name");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "createdAt");

    @Test
    void appliesDefaultSortWhenUnsorted() {
        Pageable result = PageableValidator.validate(PageRequest.of(0, 20), ALLOWED, DEFAULT_SORT);
        assertThat(result.getSort()).isEqualTo(DEFAULT_SORT);
    }

    @Test
    void rejectsOversizedPage() {
        assertThatThrownBy(() -> PageableValidator.validate(PageRequest.of(0, 101), ALLOWED, DEFAULT_SORT))
                .isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void rejectsDisallowedSortField() {
        Pageable invalid = PageRequest.of(0, 10, Sort.by("passwordHash"));
        assertThatThrownBy(() -> PageableValidator.validate(invalid, ALLOWED, DEFAULT_SORT))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("Unsupported sort field");
    }
}

