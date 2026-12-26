-- V8: Automatic concurrency-safe maintenance request reference sequence
-- Preserves all existing records (including legacy UUID-hex MNT-* references).

CREATE SEQUENCE IF NOT EXISTS seq_maintenance_reference AS BIGINT START WITH 1 INCREMENT BY 1 NO CYCLE;

DO $$
DECLARE
    max_mnt BIGINT;
BEGIN
    SELECT COALESCE(MAX(CAST(substring(request_reference FROM '^MNT-([0-9]+)$') AS BIGINT)), 0)
        INTO max_mnt FROM maintenance_requests;
    PERFORM setval('seq_maintenance_reference', CASE WHEN max_mnt > 0 THEN max_mnt ELSE 1 END, max_mnt > 0);
END $$;

