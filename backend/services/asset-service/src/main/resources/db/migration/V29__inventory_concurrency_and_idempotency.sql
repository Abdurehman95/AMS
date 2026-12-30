-- V29: Concurrency-safe inventory stock management & transaction idempotency
-- Does not alter historical migrations (V1-V28) or silently modify historical inventory data.

-- 1. Fail fast if any historical inventory balance is negative (never auto-mutate data)
DO $$
DECLARE
    bad_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO bad_count
    FROM inventory_items
    WHERE available_quantity < 0
       OR reserved_quantity < 0
       OR damaged_quantity < 0
       OR minimum_quantity < 0;

    IF bad_count > 0 THEN
        RAISE EXCEPTION 'Found % inventory_items row(s) with negative stock quantities; resolve before applying V29.', bad_count;
    END IF;
END $$;

-- 2. Guarantee DB-level non-negative stock constraint exists (also created in V14)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'inventory_items'::regclass
          AND conname = 'ck_inventory_items_available'
    ) THEN
        ALTER TABLE inventory_items
            ADD CONSTRAINT ck_inventory_items_available CHECK (available_quantity >= 0);
    END IF;
END $$;

-- 3. Track previous_available balance and optional idempotency_key on inventory_transactions
--    previous_available stays NULL for pre-V29 historical rows and is populated for all new movements.
ALTER TABLE inventory_transactions
    ADD COLUMN IF NOT EXISTS previous_available INTEGER,
    ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(120);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'inventory_transactions'::regclass
          AND conname = 'ck_inventory_tx_previous'
    ) THEN
        ALTER TABLE inventory_transactions
            ADD CONSTRAINT ck_inventory_tx_previous
            CHECK (previous_available IS NULL OR previous_available >= 0);
    END IF;
END $$;

-- 4. Partial unique index prevents duplicate processing of retried transaction submissions
CREATE UNIQUE INDEX IF NOT EXISTS uq_inventory_tx_idempotency_key
    ON inventory_transactions (idempotency_key)
    WHERE idempotency_key IS NOT NULL;

