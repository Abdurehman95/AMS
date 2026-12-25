ALTER TABLE maintenance_requests
    ADD COLUMN IF NOT EXISTS collection_location_id BIGINT,
    ADD COLUMN IF NOT EXISTS collection_location_code VARCHAR(50),
    ADD COLUMN IF NOT EXISTS collection_location_name VARCHAR(160);

