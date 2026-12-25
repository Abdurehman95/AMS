-- Add NON_COMPLIANT installation compliance state and assign routine software installation
-- management exclusively to WORKSHOP_TECHNICIAN (removing it from ASSET_OFFICER).

ALTER TABLE software_installations
    DROP CONSTRAINT IF EXISTS ck_software_installations_compliance;

ALTER TABLE software_installations
    ADD CONSTRAINT ck_software_installations_compliance
    CHECK (compliance_status IN ('COMPLIANT', 'REVIEW_REQUIRED', 'NON_COMPLIANT', 'REMOVED'));

DELETE FROM role_permissions rp
USING roles r, permissions p
WHERE rp.role_id = r.id
  AND rp.permission_id = p.id
  AND r.name = 'ASSET_OFFICER'
  AND p.code = 'SOFTWARE_INSTALL_MANAGE';

