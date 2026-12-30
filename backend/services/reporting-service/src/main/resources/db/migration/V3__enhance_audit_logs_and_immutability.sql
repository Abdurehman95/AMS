-- Standardized audit event fields, query indexes, result constraint, and DB-level immutability trigger.

ALTER TABLE audit_logs
    ADD COLUMN IF NOT EXISTS employee_id VARCHAR(100) NULL,
    ADD COLUMN IF NOT EXISTS actor_role VARCHAR(80) NULL,
    ADD COLUMN IF NOT EXISTS business_reference VARCHAR(100) NULL,
    ADD COLUMN IF NOT EXISTS reason TEXT NULL,
    ADD COLUMN IF NOT EXISTS previous_values JSONB NULL,
    ADD COLUMN IF NOT EXISTS new_values JSONB NULL,
    ADD COLUMN IF NOT EXISTS metadata JSONB NULL;

-- Normalize any legacy unexpected result values before adding CHECK constraint
UPDATE audit_logs
SET result = 'SUCCESS'
WHERE result IS NULL OR UPPER(result) NOT IN ('SUCCESS', 'FAILED', 'REJECTED');

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ck_audit_logs_result'
    ) THEN
        ALTER TABLE audit_logs
            ADD CONSTRAINT ck_audit_logs_result
            CHECK (result IN ('SUCCESS', 'FAILED', 'REJECTED'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_audit_logs_correlation_id
    ON audit_logs (correlation_id)
    WHERE correlation_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_audit_logs_business_reference
    ON audit_logs (business_reference)
    WHERE business_reference IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_audit_logs_employee_id
    ON audit_logs (employee_id)
    WHERE employee_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_audit_logs_result_timestamp
    ON audit_logs (result, event_timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity_type_timestamp
    ON audit_logs (entity_type, event_timestamp DESC);

-- Defense-in-depth immutability guard: reject UPDATE and DELETE at the database layer.
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs records are immutable and cannot be %', TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
    BEFORE UPDATE OR DELETE ON audit_logs
    FOR EACH ROW
    EXECUTE FUNCTION prevent_audit_log_mutation();

