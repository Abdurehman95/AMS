-- V32: Archive existing legacy offboarding records and remove obsolete offboarding schema objects.
-- Never modifies previously applied migrations (V1-V31).
-- Preserves all shared tables, historical operational_activities, audit_outbox_events, and Keycloak roles.

CREATE SCHEMA IF NOT EXISTS legacy_offboarding_archive;

-- Archive existing rows safely (works on both existing populated databases and fresh databases).
CREATE TABLE IF NOT EXISTS legacy_offboarding_archive.offboarding_departure_notifications AS
    SELECT * FROM public.offboarding_departure_notifications;

CREATE TABLE IF NOT EXISTS legacy_offboarding_archive.offboarding_checklists AS
    SELECT * FROM public.offboarding_checklists;

CREATE TABLE IF NOT EXISTS legacy_offboarding_archive.offboarding_checklist_items AS
    SELECT * FROM public.offboarding_checklist_items;

CREATE TABLE IF NOT EXISTS legacy_offboarding_archive.offboarding_deactivation_tasks AS
    SELECT * FROM public.offboarding_deactivation_tasks;

CREATE TABLE IF NOT EXISTS legacy_offboarding_archive.offboarding_deactivation_attempts AS
    SELECT * FROM public.offboarding_deactivation_attempts;

CREATE TABLE IF NOT EXISTS legacy_offboarding_archive.admin_notifications AS
    SELECT * FROM public.admin_notifications;

-- Remove obsolete circular/internal foreign keys before dropping active tables.
ALTER TABLE IF EXISTS public.offboarding_checklists
    DROP CONSTRAINT IF EXISTS offboarding_checklists_departure_notification_id_fkey;

ALTER TABLE IF EXISTS public.offboarding_departure_notifications
    DROP CONSTRAINT IF EXISTS offboarding_departure_notifications_checklist_id_fkey;

DROP TABLE IF EXISTS public.admin_notifications;
DROP TABLE IF EXISTS public.offboarding_deactivation_attempts;
DROP TABLE IF EXISTS public.offboarding_deactivation_tasks;
DROP TABLE IF EXISTS public.offboarding_checklist_items;
DROP TABLE IF EXISTS public.offboarding_departure_notifications;
DROP TABLE IF EXISTS public.offboarding_checklists;

DROP SEQUENCE IF EXISTS public.seq_offboarding_deactivation_task_ref;

-- Remove obsolete offboarding permission mappings and permission definitions.
DELETE FROM public.role_permissions
WHERE permission_id IN (
    SELECT id FROM public.permissions
    WHERE code IN ('OFFBOARDING_READ', 'OFFBOARDING_MANAGE', 'OFFBOARDING_EXCEPTION_APPROVE')
);

DELETE FROM public.permissions
WHERE code IN ('OFFBOARDING_READ', 'OFFBOARDING_MANAGE', 'OFFBOARDING_EXCEPTION_APPROVE');

