ALTER TABLE user_accounts
    ADD COLUMN IF NOT EXISTS department_id BIGINT REFERENCES departments (id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_user_accounts_department
    ON user_accounts (department_id);

UPDATE user_accounts ua
SET department_id = e.department_id
FROM employees e
WHERE e.keycloak_user_id = ua.keycloak_user_id
  AND e.department_id IS NOT NULL
  AND ua.department_id IS NULL;

