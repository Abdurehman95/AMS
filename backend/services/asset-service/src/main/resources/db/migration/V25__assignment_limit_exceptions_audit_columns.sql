-- Add JPA AuditableEntity columns to assignment_limit_exceptions
ALTER TABLE assignment_limit_exceptions
    ADD COLUMN IF NOT EXISTS created_by VARCHAR(100) NULL,
    ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100) NULL;

