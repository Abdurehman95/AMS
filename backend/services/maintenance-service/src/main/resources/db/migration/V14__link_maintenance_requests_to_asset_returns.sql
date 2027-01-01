-- V14: Link maintenance requests created from damaged/faulty Asset Check-In returns.
-- Never modifies previously applied migrations (V1-V13).

ALTER TABLE maintenance_requests
    ADD COLUMN IF NOT EXISTS asset_return_id BIGINT,
    ADD COLUMN IF NOT EXISTS asset_return_reference VARCHAR(60);

CREATE INDEX IF NOT EXISTS idx_maint_req_asset_return_id
    ON maintenance_requests (asset_return_id)
    WHERE asset_return_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_maint_req_asset_return_id
    ON maintenance_requests (asset_return_id)
    WHERE asset_return_id IS NOT NULL;

