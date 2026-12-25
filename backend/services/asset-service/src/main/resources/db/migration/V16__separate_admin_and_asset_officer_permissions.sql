-- Separate System Administrator and Asset Officer responsibilities.
-- SYSTEM_ADMIN exclusively owns department, employee, and asset category/classification management.
-- ASSET_OFFICER retains read/select access (authenticated GET endpoints) for asset lifecycle operations
-- without create/edit/deactivate/delete permissions on departments, employees, or asset categories.

DELETE FROM role_permissions rp
USING roles r, permissions p
WHERE rp.role_id = r.id
  AND rp.permission_id = p.id
  AND r.name = 'ASSET_OFFICER'
  AND p.code IN (
      'DEPARTMENT_CATEGORY_MANAGE',
      'DEPARTMENT_CATEGORY_DEACTIVATE',
      'EMPLOYEE_MANAGE',
      'EMPLOYEE_DEACTIVATE'
  );

