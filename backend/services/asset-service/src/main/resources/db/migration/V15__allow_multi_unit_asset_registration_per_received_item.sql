-- Allow registering multiple individual physical assets (up to received_items.quantity)
-- from a single verified and qualified FIXED_ASSET received item line.
-- Keeps received_items.qualified_asset_id as a backwards-compatible link to the first registered asset.

ALTER TABLE assets
    DROP CONSTRAINT IF EXISTS uk_assets_received_item;

CREATE INDEX IF NOT EXISTS idx_assets_received_item_id
    ON assets (received_item_id)
    WHERE received_item_id IS NOT NULL;

