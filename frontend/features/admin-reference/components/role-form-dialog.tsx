"use client";

import { useState, type FormEvent } from "react";
import { Save, ShieldPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type {
  ActorCategory,
  CreateRolePayload,
  PermissionDefinition,
  RoleSummary,
  UpdateRolePayload,
} from "@/entities/rbac/model/rbac.types";
import { PermissionSelector } from "@/features/admin-reference/components/permission-selector";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { FormField } from "@/shared/components/forms/form-field";
import { APPLICATION_ROLES, ROLE_LABELS } from "@/shared/constants/roles";

function sanitizeForActor(
  codes: readonly string[],
  catalog: readonly PermissionDefinition[],
  actor: ActorCategory,
): string[] {
  const byCode = new Map(catalog.map((p) => [p.code, p]));
  return codes.filter((code) => {
    const p = byCode.get(code);
    if (!p) return false;
    if (actor === "AUDITOR" && !p.readOnlySafe) return false;
    if (actor !== "SYSTEM_ADMIN" && p.critical) return false;
    return true;
  });
}

function RoleFormBody({
  mode,
  initialRole,
  permissionCatalog,
  onCreate,
  onUpdate,
  onClose,
}: {
  mode: "create" | "edit";
  initialRole: RoleSummary | null;
  permissionCatalog: readonly PermissionDefinition[];
  onCreate: (payload: CreateRolePayload) => Promise<void>;
  onUpdate: (roleId: number, payload: UpdateRolePayload) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(() =>
    mode === "edit" && initialRole ? initialRole.name : "",
  );
  const [displayName, setDisplayName] = useState(() =>
    mode === "edit" && initialRole ? initialRole.displayName : "",
  );
  const [actorCategory, setActorCategory] = useState<ActorCategory>(() =>
    mode === "edit" && initialRole
      ? initialRole.actorCategory
      : "ASSET_OFFICER",
  );
  const [description, setDescription] = useState(() =>
    mode === "edit" && initialRole ? initialRole.description ?? "" : "",
  );
  const [active, setActive] = useState(() =>
    mode === "edit" && initialRole ? initialRole.active : true,
  );
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>(() =>
    mode === "edit" && initialRole ? initialRole.permissions : ["ASSET_READ"],
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleActorChange = (nextActor: ActorCategory) => {
    setActorCategory(nextActor);
    setSelectedPermissions((prev) =>
      sanitizeForActor(prev, permissionCatalog, nextActor),
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (mode === "create") {
      const trimmedName = name.trim();
      if (!trimmedName) {
        setErrorMsg("Role Name is required.");
        return;
      }
      if (!/^[A-Za-z][A-Za-z0-9_\- ]{1,78}$/.test(trimmedName)) {
        setErrorMsg(
          "Role Name must start with a letter and contain only letters, digits, spaces, hyphens, or underscores.",
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === "create") {
        await onCreate({
          name: name.trim(),
          displayName: displayName.trim() || undefined,
          actorCategory,
          description: description.trim() || undefined,
          active,
          permissionCodes: Array.from(new Set(selectedPermissions)),
        });
      } else if (initialRole) {
        await onUpdate(initialRole.id, {
          displayName: displayName.trim() || initialRole.displayName,
          description: description.trim(),
          active,
          permissionCodes: Array.from(new Set(selectedPermissions)),
        });
      }
      onClose();
    } catch (err) {
      setErrorMsg(resolveErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const isProtectedSystem = mode === "edit" && Boolean(initialRole?.systemRole);

  return (
    <>
      <DialogHeader className="border-b border-border/60 px-4 py-3.5 pr-10 sm:px-6 sm:py-4">
        <DialogTitle className="flex items-center gap-2 text-lg">
          {mode === "create" ? (
            <>
              <ShieldPlus className="size-5 text-primary" aria-hidden="true" />
              <span>Create Role</span>
            </>
          ) : (
            <>
              <Save className="size-5 text-primary" aria-hidden="true" />
              <span>Edit Role — {initialRole?.name}</span>
            </>
          )}
        </DialogTitle>
        <DialogDescription>
          {mode === "create"
            ? "Define a new Asset-ERP role tied to one of the seven business actor categories and grant module permissions."
            : "Update role metadata and permission grants. Changes persist directly to backend authorization."}
        </DialogDescription>
      </DialogHeader>

      <form
        id="role-form-dialog"
        onSubmit={handleSubmit}
        className="flex-1 space-y-5 overflow-y-auto px-4 py-2 sm:px-6"
      >
        {errorMsg ? (
          <FeedbackBanner
            tone="destructive"
            title={
              mode === "create"
                ? "Unable to create role"
                : "Unable to save role changes"
            }
            description={errorMsg}
          />
        ) : null}

        {isProtectedSystem ? (
          <FeedbackBanner
            tone="info"
            title="Protected System Role"
            description="Core actor identity, role code, and active state are locked on protected system roles. Non-mandatory permission grants remain configurable within actor security guardrails."
          />
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Role Name"
            htmlFor="role-name-input"
            required={mode === "create"}
            hint="Normalized to UPPER_SNAKE_CASE and synced as a Keycloak realm role."
          >
            <Input
              id="role-name-input"
              value={name}
              disabled={mode === "edit"}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., INVENTORY_CLERK"
              required={mode === "create"}
            />
          </FormField>

          <FormField
            label="Actor Category"
            htmlFor="role-actor-select"
            required
            hint="Maps this role to its owning Asset-ERP workspace & security scope."
          >
            <Select
              value={actorCategory}
              disabled={mode === "edit"}
              onValueChange={(val) => {
                if (val) handleActorChange(val as ActorCategory);
              }}
            >
              <SelectTrigger id="role-actor-select">
                <SelectValue placeholder="Select actor category" />
              </SelectTrigger>
              <SelectContent>
                {APPLICATION_ROLES.map((actor) => (
                  <SelectItem key={actor} value={actor}>
                    {ROLE_LABELS[actor]} ({actor})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField
            label="Display Name"
            htmlFor="role-display-name"
            hint="Friendly title shown in role directory and assignments."
          >
            <Input
              id="role-display-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g., Junior Inventory Clerk"
            />
          </FormField>

          <div className="flex items-center justify-between rounded-lg border border-border/70 px-3 py-2">
            <div>
              <p className="text-xs font-medium text-foreground">Role Status</p>
              <p className="text-[11px] text-muted-foreground">
                {active ? "Active and assignable" : "Inactive (suspended)"}
              </p>
            </div>
            <Switch
              checked={active}
              disabled={isProtectedSystem}
              aria-label="Toggle role active status"
              onCheckedChange={(checked) => setActive(Boolean(checked))}
            />
          </div>
        </div>

        <FormField label="Description" htmlFor="role-description">
          <Textarea
            id="role-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Summarize responsibilities and scope covered by this role..."
            rows={2}
          />
        </FormField>

        <div className="space-y-2 pb-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Permission Grants
          </h3>
          <PermissionSelector
            catalog={permissionCatalog}
            selectedCodes={selectedPermissions}
            onChange={setSelectedPermissions}
            actorCategory={actorCategory}
            isSystemRole={Boolean(initialRole?.systemRole)}
          />
        </div>
      </form>

      <DialogFooter className="border-t border-border/60 px-4 py-3 sm:px-6">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={submitting}
        >
          Cancel
        </Button>
        <Button type="submit" form="role-form-dialog" disabled={submitting}>
          {submitting
            ? mode === "create"
              ? "Creating..."
              : "Saving..."
            : mode === "create"
              ? "Create Role"
              : "Save Changes"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function RoleFormDialog({
  open,
  onOpenChange,
  mode,
  initialRole,
  permissionCatalog,
  onCreate,
  onUpdate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  initialRole: RoleSummary | null;
  permissionCatalog: readonly PermissionDefinition[];
  onCreate: (payload: CreateRolePayload) => Promise<void>;
  onUpdate: (roleId: number, payload: UpdateRolePayload) => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-4 overflow-hidden p-0 sm:max-w-3xl">
        {open ? (
          <RoleFormBody
            key={`${mode}-${initialRole?.id ?? "new"}`}
            mode={mode}
            initialRole={initialRole}
            permissionCatalog={permissionCatalog}
            onCreate={onCreate}
            onUpdate={onUpdate}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
