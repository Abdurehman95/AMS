package com.asseterp.common.identifier;

import java.util.Locale;
import java.util.regex.Pattern;

public final class BusinessIdentifierFormat {

    private static final Pattern PREFIX_PATTERN = Pattern.compile("^[A-Z][A-Z0-9]*$");
    private static final Pattern SEQUENCE_NAME_PATTERN = Pattern.compile("^[a-z][a-z0-9_]*$");

    private BusinessIdentifierFormat() {
    }

    public static String format(String prefix, long sequenceNumber) {
        String normalizedPrefix = validatePrefix(prefix);
        if (sequenceNumber < 1L) {
            throw new IllegalArgumentException(
                    "Sequence number must be >= 1 for prefix '" + normalizedPrefix + "', got: " + sequenceNumber);
        }
        return String.format(Locale.ROOT, "%s-%04d", normalizedPrefix, sequenceNumber);
    }

    public static String validatePrefix(String prefix) {
        if (prefix == null || prefix.isBlank()) {
            throw new IllegalArgumentException("Identifier prefix must not be blank.");
        }
        String normalized = prefix.trim().toUpperCase(Locale.ROOT);
        if (!PREFIX_PATTERN.matcher(normalized).matches()) {
            throw new IllegalArgumentException(
                    "Identifier prefix must contain only uppercase alphanumeric characters: '" + prefix + "'.");
        }
        return normalized;
    }

    public static String validateSequenceName(String sequenceName) {
        if (sequenceName == null || !SEQUENCE_NAME_PATTERN.matcher(sequenceName).matches()) {
            throw new IllegalArgumentException(
                    "Invalid PostgreSQL sequence name: '" + sequenceName + "'.");
        }
        return sequenceName;
    }
}

