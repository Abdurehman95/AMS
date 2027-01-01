-- V35: Expand asset_returns with explicit physical receipt confirmation, structured return reason,
-- category-aware physical checklist findings, and functional inspection results.
-- Forward-only; preserves V1-V34 and all existing check-in/return records (RET-0001, RET-0002, etc.).

ALTER TABLE asset_returns
    ADD COLUMN IF NOT EXISTS return_reason_code VARCHAR(40),
    ADD COLUMN IF NOT EXISTS physical_receipt_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS physical_receipt_confirmed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS physical_receipt_confirmed_by_subject_id VARCHAR(100),
    ADD COLUMN IF NOT EXISTS tag_matches_database BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS serial_model_verified BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS actual_presenter_name VARCHAR(180),
    ADD COLUMN IF NOT EXISTS actual_presenter_subject_id VARCHAR(100),
    ADD COLUMN IF NOT EXISTS third_party_return BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS discrepancy_notes TEXT,
    ADD COLUMN IF NOT EXISTS physical_checklist_json JSONB,
    ADD COLUMN IF NOT EXISTS functional_checks_json JSONB;

ALTER TABLE asset_returns DROP CONSTRAINT IF EXISTS ck_asset_returns_reason_code;
ALTER TABLE asset_returns
    ADD CONSTRAINT ck_asset_returns_reason_code
    CHECK (return_reason_code IS NULL OR return_reason_code IN (
        'REPLACEMENT',
        'TEMPORARY_RETURN',
        'DEPARTMENT_REASSIGNMENT',
        'MAINTENANCE',
        'NO_LONGER_REQUIRED',
        'OTHER'
    ));

