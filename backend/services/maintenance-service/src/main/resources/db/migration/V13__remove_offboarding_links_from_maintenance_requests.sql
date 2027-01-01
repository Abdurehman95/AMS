-- V13: Remove legacy offboarding linkage columns and indexes from maintenance_requests.
-- Never modifies previously applied migrations (V1-V12).

DROP INDEX IF EXISTS uq_maint_req_offboarding_item;
DROP INDEX IF EXISTS idx_maint_req_offboarding_checklist;

ALTER TABLE maintenance_requests
    DROP COLUMN IF EXISTS offboarding_item_id,
    DROP COLUMN IF EXISTS offboarding_checklist_ref,
    DROP COLUMN IF EXISTS offboarding_checklist_id;

