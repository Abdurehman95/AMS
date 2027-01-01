-- V12: Link maintenance requests created from hardware offboarding returns.
-- Never modifies previously applied migrations (V1-V11).

ALTER TABLE maintenance_requests
    ADD COLUMN IF NOT EXISTS offboarding_checklist_id BIGINT,
    ADD COLUMN IF NOT EXISTS offboarding_checklist_ref VARCHAR(60),
    ADD COLUMN IF NOT EXISTS offboarding_item_id BIGINT;

CREATE INDEX IF NOT EXISTS idx_maint_req_offboarding_checklist
    ON maintenance_requests (offboarding_checklist_id)
    WHERE offboarding_checklist_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_maint_req_offboarding_item
    ON maintenance_requests (offboarding_item_id)
    WHERE offboarding_item_id IS NOT NULL;

