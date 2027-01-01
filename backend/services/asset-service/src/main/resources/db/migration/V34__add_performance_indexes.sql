-- Forward-only performance indexes aligned with Asset Service hot query paths.
-- No tables, columns, constraints, or business data are altered.

CREATE INDEX IF NOT EXISTS idx_assets_created_id_desc
    ON assets (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_assets_status
    ON assets (status);

CREATE INDEX IF NOT EXISTS idx_assets_condition
    ON assets (current_condition);

CREATE INDEX IF NOT EXISTS idx_assets_acquisition_date
    ON assets (acquisition_date);

CREATE INDEX IF NOT EXISTS idx_assets_lower_serial
    ON assets (LOWER(serial_number));

CREATE INDEX IF NOT EXISTS idx_asset_assignments_assigned_id_desc
    ON asset_assignments (assigned_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_asset_assignments_status_assigned
    ON asset_assignments (status, assigned_at DESC);

CREATE INDEX IF NOT EXISTS idx_asset_assignments_asset_assigned_id_desc
    ON asset_assignments (asset_id, assigned_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_asset_assignments_custodian_user_id
    ON asset_assignments (custodian_user_id);

CREATE INDEX IF NOT EXISTS idx_asset_assignments_transfer_request_id
    ON asset_assignments (transfer_request_id);

CREATE INDEX IF NOT EXISTS idx_asset_returns_requested_id_desc
    ON asset_returns (requested_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_asset_returns_employee_subject_id
    ON asset_returns (employee_subject_id);

CREATE INDEX IF NOT EXISTS idx_asset_returns_department_id
    ON asset_returns (department_id);

CREATE INDEX IF NOT EXISTS idx_asset_returns_employee_id
    ON asset_returns (employee_id);

CREATE INDEX IF NOT EXISTS idx_license_allocations_status
    ON license_allocations (status);

CREATE INDEX IF NOT EXISTS idx_license_allocations_department_id
    ON license_allocations (department_id);

CREATE INDEX IF NOT EXISTS idx_op_activities_actor_occurred_desc
    ON operational_activities (actor_subject_id, occurred_at DESC);

