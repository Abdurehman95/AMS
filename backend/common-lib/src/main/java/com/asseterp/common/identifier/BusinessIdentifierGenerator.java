package com.asseterp.common.identifier;

import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Concurrency-safe, database-backed business identifier generator using independent
 * PostgreSQL sequences. Sequence advances are non-transactional in PostgreSQL, so
 * identifiers are never reused after rollbacks, deletions, or deactivations.
 */
public class BusinessIdentifierGenerator {

    private final JdbcTemplate jdbcTemplate;

    public BusinessIdentifierGenerator(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public String nextId(String prefix, String sequenceName) {
        String safePrefix = BusinessIdentifierFormat.validatePrefix(prefix);
        String safeSequence = BusinessIdentifierFormat.validateSequenceName(sequenceName);
        Long nextValue = jdbcTemplate.queryForObject(
                "SELECT nextval('" + safeSequence + "')", Long.class);
        if (nextValue == null || nextValue < 1L) {
            throw new IllegalStateException(
                    "Sequence '" + safeSequence + "' returned an invalid value: " + nextValue);
        }
        return BusinessIdentifierFormat.format(safePrefix, nextValue);
    }
}

