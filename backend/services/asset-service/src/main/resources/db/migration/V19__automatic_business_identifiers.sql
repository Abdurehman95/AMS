-- V19: Automatic concurrency-safe business identifiers via independent PostgreSQL sequences
-- Preserves all existing valid identifiers and backfills missing reference columns safely.

-- 1. Create independent sequences for all asset-service business entities
CREATE SEQUENCE IF NOT EXISTS seq_employee_code AS BIGINT START WITH 1 INCREMENT BY 1 NO CYCLE;
CREATE SEQUENCE IF NOT EXISTS seq_asset_tag AS BIGINT START WITH 1 INCREMENT BY 1 NO CYCLE;
CREATE SEQUENCE IF NOT EXISTS seq_transfer_reference AS BIGINT START WITH 1 INCREMENT BY 1 NO CYCLE;
CREATE SEQUENCE IF NOT EXISTS seq_disposal_reference AS BIGINT START WITH 1 INCREMENT BY 1 NO CYCLE;
CREATE SEQUENCE IF NOT EXISTS seq_kit_issue_reference AS BIGINT START WITH 1 INCREMENT BY 1 NO CYCLE;
CREATE SEQUENCE IF NOT EXISTS seq_license_code AS BIGINT START WITH 1 INCREMENT BY 1 NO CYCLE;
CREATE SEQUENCE IF NOT EXISTS seq_inventory_sku AS BIGINT START WITH 1 INCREMENT BY 1 NO CYCLE;

-- 2. Add missing transfer_reference column to asset_transfer_requests & backfill safely
ALTER TABLE asset_transfer_requests
    ADD COLUMN IF NOT EXISTS transfer_reference VARCHAR(50);

WITH numbered AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS rn
    FROM asset_transfer_requests
    WHERE transfer_reference IS NULL OR BTRIM(transfer_reference) = ''
)
UPDATE asset_transfer_requests t
SET transfer_reference = 'TRF-' || LPAD(n.rn::TEXT, GREATEST(4, LENGTH(n.rn::TEXT)), '0')
FROM numbered n
WHERE t.id = n.id;

ALTER TABLE asset_transfer_requests
    ALTER COLUMN transfer_reference SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uk_asset_transfer_requests_reference'
    ) THEN
        ALTER TABLE asset_transfer_requests
            ADD CONSTRAINT uk_asset_transfer_requests_reference UNIQUE (transfer_reference);
    END IF;
END $$;

-- 3. Add missing disposal_reference column to asset_disposal_requests & backfill safely
ALTER TABLE asset_disposal_requests
    ADD COLUMN IF NOT EXISTS disposal_reference VARCHAR(50);

WITH numbered AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS rn
    FROM asset_disposal_requests
    WHERE disposal_reference IS NULL OR BTRIM(disposal_reference) = ''
)
UPDATE asset_disposal_requests d
SET disposal_reference = 'DSP-' || LPAD(n.rn::TEXT, GREATEST(4, LENGTH(n.rn::TEXT)), '0')
FROM numbered n
WHERE d.id = n.id;

ALTER TABLE asset_disposal_requests
    ALTER COLUMN disposal_reference SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uk_asset_disposal_requests_reference'
    ) THEN
        ALTER TABLE asset_disposal_requests
            ADD CONSTRAINT uk_asset_disposal_requests_reference UNIQUE (disposal_reference);
    END IF;
END $$;

-- 4. Add missing issue_reference column to onboarding_kit_issues & backfill safely
ALTER TABLE onboarding_kit_issues
    ADD COLUMN IF NOT EXISTS issue_reference VARCHAR(50);

WITH numbered AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS rn
    FROM onboarding_kit_issues
    WHERE issue_reference IS NULL OR BTRIM(issue_reference) = ''
)
UPDATE onboarding_kit_issues k
SET issue_reference = 'KIT-' || LPAD(n.rn::TEXT, GREATEST(4, LENGTH(n.rn::TEXT)), '0')
FROM numbered n
WHERE k.id = n.id;

ALTER TABLE onboarding_kit_issues
    ALTER COLUMN issue_reference SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uk_onboarding_kit_issues_reference'
    ) THEN
        ALTER TABLE onboarding_kit_issues
            ADD CONSTRAINT uk_onboarding_kit_issues_reference UNIQUE (issue_reference);
    END IF;
END $$;

-- 5. Initialize every sequence strictly from the highest existing PREFIX-<digits> identifier
-- Existing non-matching legacy codes (e.g., AST-2-2026, ABE-01, USR-CUSTODIAN2) are preserved untouched.
DO $$
DECLARE
    max_emp BIGINT;
    max_ast BIGINT;
    max_trf BIGINT;
    max_dsp BIGINT;
    max_kit BIGINT;
    max_lic BIGINT;
    max_inv BIGINT;
BEGIN
    SELECT COALESCE(MAX(CAST(substring(employee_code FROM '^EMP-([0-9]+)$') AS BIGINT)), 0)
        INTO max_emp FROM employees;
    PERFORM setval('seq_employee_code', CASE WHEN max_emp > 0 THEN max_emp ELSE 1 END, max_emp > 0);

    SELECT COALESCE(MAX(CAST(substring(asset_tag FROM '^AST-([0-9]+)$') AS BIGINT)), 0)
        INTO max_ast FROM assets;
    PERFORM setval('seq_asset_tag', CASE WHEN max_ast > 0 THEN max_ast ELSE 1 END, max_ast > 0);

    SELECT COALESCE(MAX(CAST(substring(transfer_reference FROM '^TRF-([0-9]+)$') AS BIGINT)), 0)
        INTO max_trf FROM asset_transfer_requests;
    PERFORM setval('seq_transfer_reference', CASE WHEN max_trf > 0 THEN max_trf ELSE 1 END, max_trf > 0);

    SELECT COALESCE(MAX(CAST(substring(disposal_reference FROM '^DSP-([0-9]+)$') AS BIGINT)), 0)
        INTO max_dsp FROM asset_disposal_requests;
    PERFORM setval('seq_disposal_reference', CASE WHEN max_dsp > 0 THEN max_dsp ELSE 1 END, max_dsp > 0);

    SELECT COALESCE(MAX(CAST(substring(issue_reference FROM '^KIT-([0-9]+)$') AS BIGINT)), 0)
        INTO max_kit FROM onboarding_kit_issues;
    PERFORM setval('seq_kit_issue_reference', CASE WHEN max_kit > 0 THEN max_kit ELSE 1 END, max_kit > 0);

    SELECT COALESCE(MAX(CAST(substring(license_code FROM '^LIC-([0-9]+)$') AS BIGINT)), 0)
        INTO max_lic FROM software_licenses;
    PERFORM setval('seq_license_code', CASE WHEN max_lic > 0 THEN max_lic ELSE 1 END, max_lic > 0);

    SELECT COALESCE(MAX(CAST(substring(sku FROM '^INV-([0-9]+)$') AS BIGINT)), 0)
        INTO max_inv FROM inventory_items;
    PERFORM setval('seq_inventory_sku', CASE WHEN max_inv > 0 THEN max_inv ELSE 1 END, max_inv > 0);
END $$;

