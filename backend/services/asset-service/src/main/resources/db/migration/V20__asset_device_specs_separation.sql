-- V20: Separate Hardware Model product definitions from individual Physical Asset specifications.
-- Non-destructive migration: preserves all existing models, assets, and receiving records.

ALTER TABLE assets
    ADD COLUMN IF NOT EXISTS warranty_start_date DATE,
    ADD COLUMN IF NOT EXISTS other_specs TEXT;

-- Ensure legacy model-level specification columns remain nullable and unused by new models.
ALTER TABLE hardware_models
    ALTER COLUMN default_processor DROP NOT NULL,
    ALTER COLUMN default_ram_spec DROP NOT NULL,
    ALTER COLUMN default_storage_spec DROP NOT NULL,
    ALTER COLUMN default_operating_system DROP NOT NULL;

