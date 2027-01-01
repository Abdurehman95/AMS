-- Forward-only performance indexes aligned with Reporting Service hot query paths.

CREATE INDEX IF NOT EXISTS idx_audit_logs_event_ts_id_desc
    ON audit_logs (event_timestamp DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_ts_desc
    ON audit_logs (performed_by_subject_id, event_timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity_ts_desc
    ON audit_logs (entity_type, entity_id, event_timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_report_records_generated_id_desc
    ON report_records (generated_at DESC, id DESC);

