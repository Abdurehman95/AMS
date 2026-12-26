package com.asseterp.common.identifier;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

class BusinessIdentifierFormatTest {

    @Test
    void formatsMinimumFourDigitsAndExpandsWithoutTruncation() {
        assertEquals("EMP-0001", BusinessIdentifierFormat.format("EMP", 1));
        assertEquals("AST-0042", BusinessIdentifierFormat.format("ast", 42));
        assertEquals("MNT-9999", BusinessIdentifierFormat.format("MNT", 9999));
        assertEquals("KIT-10000", BusinessIdentifierFormat.format("KIT", 10000));
        assertEquals("INV-123456", BusinessIdentifierFormat.format("INV", 123456));
    }

    @Test
    void rejectsInvalidPrefixSequenceNumberOrSequenceName() {
        assertThrows(IllegalArgumentException.class, () -> BusinessIdentifierFormat.format("", 1));
        assertThrows(IllegalArgumentException.class, () -> BusinessIdentifierFormat.format("EMP-1", 1));
        assertThrows(IllegalArgumentException.class, () -> BusinessIdentifierFormat.format("EMP", 0));
        assertThrows(IllegalArgumentException.class, () -> BusinessIdentifierFormat.format("EMP", -5));
        assertThrows(IllegalArgumentException.class, () ->
                BusinessIdentifierFormat.validateSequenceName("seq_emp; DROP TABLE employees"));
        assertThrows(IllegalArgumentException.class, () ->
                BusinessIdentifierFormat.validateSequenceName("SEQ_UPPER"));
        assertEquals("seq_employee_code", BusinessIdentifierFormat.validateSequenceName("seq_employee_code"));
    }
}

