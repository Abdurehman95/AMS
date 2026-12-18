ALTER TABLE user_accounts
    ADD COLUMN IF NOT EXISTS phone VARCHAR(40),
    ADD COLUMN IF NOT EXISTS avatar_storage_key VARCHAR(255),
    ADD COLUMN IF NOT EXISTS avatar_content_type VARCHAR(100),
    ADD COLUMN IF NOT EXISTS avatar_updated_at TIMESTAMPTZ;

