ALTER TABLE maintenance_diagnoses
    ADD COLUMN IF NOT EXISTS repair_classification VARCHAR(30) NOT NULL DEFAULT 'ROUTINE_REPAIR',
    ADD COLUMN IF NOT EXISTS replacement_details TEXT,
    ADD COLUMN IF NOT EXISTS required_parts TEXT,
    ADD COLUMN IF NOT EXISTS estimated_cost NUMERIC(19, 2);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ck_diagnoses_repair_classification'
    ) THEN
        ALTER TABLE maintenance_diagnoses
            ADD CONSTRAINT ck_diagnoses_repair_classification
                CHECK (repair_classification IN ('ROUTINE_REPAIR', 'MINOR_REPLACEMENT', 'MAJOR_REPLACEMENT'));
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ck_diagnoses_estimated_cost'
    ) THEN
        ALTER TABLE maintenance_diagnoses
            ADD CONSTRAINT ck_diagnoses_estimated_cost
                CHECK (estimated_cost IS NULL OR estimated_cost >= 0);
    END IF;
END $$;

UPDATE maintenance_diagnoses
SET repair_classification = 'MAJOR_REPLACEMENT'
WHERE major_repair_required = TRUE
  AND repair_classification = 'ROUTINE_REPAIR';

ALTER TABLE maintenance_approvals
    ADD COLUMN IF NOT EXISTS diagnosis_id BIGINT,
    ADD COLUMN IF NOT EXISTS repair_classification VARCHAR(30),
    ADD COLUMN IF NOT EXISTS replacement_details TEXT,
    ADD COLUMN IF NOT EXISTS estimated_cost NUMERIC(19, 2);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_approvals_diagnosis'
    ) THEN
        ALTER TABLE maintenance_approvals
            ADD CONSTRAINT fk_approvals_diagnosis
                FOREIGN KEY (diagnosis_id) REFERENCES maintenance_diagnoses (id) ON DELETE SET NULL;
    END IF;
END $$;

UPDATE maintenance_approvals ma
SET repair_classification = 'MAJOR_REPLACEMENT'
WHERE ma.repair_classification IS NULL
  AND EXISTS (
      SELECT 1 FROM maintenance_diagnoses md
      WHERE md.maintenance_request_id = ma.maintenance_request_id
        AND md.major_repair_required = TRUE
  );

