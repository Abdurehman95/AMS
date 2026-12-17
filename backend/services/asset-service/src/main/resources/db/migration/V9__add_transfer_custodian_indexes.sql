CREATE INDEX IF NOT EXISTS idx_transfer_requested_by ON asset_transfer_requests (requested_by_subject_id);
CREATE INDEX IF NOT EXISTS idx_transfer_from_custodian ON asset_transfer_requests (from_custodian_subject_id);
CREATE INDEX IF NOT EXISTS idx_transfer_to_custodian ON asset_transfer_requests (to_custodian_subject_id);

