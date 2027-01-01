-- Forward-only performance indexes aligned with Maintenance Service hot query paths.
-- Drops redundant non-unique index superseded by uq_maint_req_asset_return_id (V14).

DROP INDEX IF EXISTS idx_maint_req_asset_return_id;

CREATE INDEX IF NOT EXISTS idx_maint_req_date_id_desc
    ON maintenance_requests (request_date DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_maint_req_requested_by
    ON maintenance_requests (requested_by_subject_id);

CREATE INDEX IF NOT EXISTS idx_maint_req_tech_status
    ON maintenance_requests (assigned_technician_subject_id, status);

CREATE INDEX IF NOT EXISTS idx_maint_req_asset_status
    ON maintenance_requests (asset_id, status);

CREATE INDEX IF NOT EXISTS idx_maint_req_asset_date_desc
    ON maintenance_requests (asset_id, request_date DESC);

CREATE INDEX IF NOT EXISTS idx_maint_req_status_date_id_desc
    ON maintenance_requests (status, request_date DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_maint_approvals_pending_requested
    ON maintenance_approvals (requested_at ASC, id ASC)
    WHERE approval_status = 'PENDING';

CREATE INDEX IF NOT EXISTS idx_maint_approvals_req_requested_desc
    ON maintenance_approvals (maintenance_request_id, requested_at DESC);

CREATE INDEX IF NOT EXISTS idx_maint_approvals_diagnosis_id
    ON maintenance_approvals (diagnosis_id);

CREATE INDEX IF NOT EXISTS idx_maint_inspections_req_date_desc
    ON maintenance_inspections (maintenance_request_id, inspection_date DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_maint_diagnoses_req_date_desc
    ON maintenance_diagnoses (maintenance_request_id, diagnosed_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_maint_work_records_req_created_desc
    ON maintenance_work_records (maintenance_request_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_maint_activities_actor_occurred_desc
    ON maintenance_activities (actor_subject_id, occurred_at DESC);

