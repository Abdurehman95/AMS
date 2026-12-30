-- Correct module enum value for ASSIGNMENT_EXCEPTION_APPROVE to match PermissionModule.ASSET_ASSIGNMENT
UPDATE permissions
SET module = 'ASSET_ASSIGNMENT'
WHERE code = 'ASSIGNMENT_EXCEPTION_APPROVE'
  AND module = 'ASSIGNMENT';

