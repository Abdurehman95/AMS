-- Assign MAINTENANCE_ASSIGN exclusively to SYSTEM_ADMIN so System Administrators
-- review submitted maintenance requests and assign available WORKSHOP_TECHNICIAN accounts,
-- while ASSET_OFFICER no longer carries technician assignment responsibility.

DELETE FROM role_permissions rp
USING roles r, permissions p
WHERE rp.role_id = r.id
  AND rp.permission_id = p.id
  AND r.name = 'ASSET_OFFICER'
  AND p.code = 'MAINTENANCE_ASSIGN';

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code = 'MAINTENANCE_ASSIGN'
WHERE r.name = 'SYSTEM_ADMIN'
ON CONFLICT DO NOTHING;
