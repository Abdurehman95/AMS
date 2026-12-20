"use client";

import { useMemo, useState } from "react";
import { Lock, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type {
  ActorCategory,
  PermissionActionType,
  PermissionDefinition,
  PermissionModule,
} from "@/entities/rbac/model/rbac.types";
import { PermissionActionBadge } from "@/features/admin-reference/components/permission-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";

export const MODULE_ORDER: readonly PermissionModule[] = [
  "SYSTEM_ADMINISTRATION",
  "RECEIVING_INVENTORY",
  "ASSET_MANAGEMENT",
  "ASSET_ASSIGNMENT",
  "ASSET_TRANSFER",
  "MAINTENANCE",
  "ASSET_DISPOSAL",
  "SOFTWARE_LICENSING",
  "REPORTING_AUDIT",
] as const;

export const MODULE_LABELS: Record<PermissionModule, string> = {
  SYSTEM_ADMINISTRATION: "System Administration",
  RECEIVING_INVENTORY: "Receiving & Inventory",
  ASSET_MANAGEMENT: "Asset Management",
  ASSET_ASSIGNMENT: "Asset Assignment",
  ASSET_TRANSFER: "Asset Transfer",
  MAINTENANCE: "Workshop Maintenance",
  ASSET_DISPOSAL: "Asset Disposal",
  SOFTWARE_LICENSING: "Software Licensing",
  REPORTING_AUDIT: "Reporting & Audit",
};

const MANDATORY_ADMIN_CODES = new Set([
  "ROLE_READ",
  "ROLE_CREATE",
  "ROLE_UPDATE",
  "ROLE_DELETE",
  "ROLE_ASSIGN",
  "PERMISSION_READ",
  "USER_ACCOUNT_MANAGE",
]);

function getConstraintReason(
  perm: PermissionDefinition,
  actorCategory: ActorCategory,
  isSystemRole: boolean,
): string | null {
  if (actorCategory === "AUDITOR" && !perm.readOnlySafe) {
    return "AUDITOR roles are strictly read-only.";
  }
  if (actorCategory !== "SYSTEM_ADMIN" && perm.critical) {
    return "Critical security permissions require SYSTEM_ADMIN.";
  }
  if (
    isSystemRole &&
    actorCategory === "SYSTEM_ADMIN" &&
    MANDATORY_ADMIN_CODES.has(perm.code)
  ) {
    return "Mandatory governance permission on SYSTEM_ADMIN.";
  }
  return null;
}

export function PermissionSelector({
  catalog,
  selectedCodes,
  onChange,
  actorCategory,
  isSystemRole = false,
  disabled = false,
}: {
  catalog: readonly PermissionDefinition[];
  selectedCodes: readonly string[];
  onChange: (nextCodes: string[]) => void;
  actorCategory: ActorCategory;
  isSystemRole?: boolean;
  disabled?: boolean;
}) {
  const [actionFilter, setActionFilter] = useState<PermissionActionType | "ALL">(
    "ALL",
  );

  const selectedSet = useMemo(() => new Set(selectedCodes), [selectedCodes]);

  const groupedModules = useMemo(() => {
    const byModule = new Map<PermissionModule, PermissionDefinition[]>();
    for (const mod of MODULE_ORDER) {
      byModule.set(mod, []);
    }
    for (const perm of catalog) {
      if (actionFilter !== "ALL" && perm.actionType !== actionFilter) {
        continue;
      }
      const bucket = byModule.get(perm.module) ?? [];
      bucket.push(perm);
      byModule.set(perm.module, bucket);
    }
    return MODULE_ORDER.map((mod) => ({
      module: mod,
      label: MODULE_LABELS[mod],
      items: byModule.get(mod) ?? [],
    })).filter((g) => g.items.length > 0);
  }, [actionFilter, catalog]);

  const toggleCode = (perm: PermissionDefinition, nextChecked: boolean) => {
    if (disabled) return;
    const reason = getConstraintReason(perm, actorCategory, isSystemRole);
    if (reason) return;

    const next = new Set(selectedSet);
    if (nextChecked) {
      next.add(perm.code);
    } else {
      next.delete(perm.code);
    }
    onChange(Array.from(next));
  };

  const selectAllInGroup = (items: readonly PermissionDefinition[]) => {
    if (disabled) return;
    const next = new Set(selectedSet);
    for (const item of items) {
      const reason = getConstraintReason(item, actorCategory, isSystemRole);
      if (!reason) {
        next.add(item.code);
      }
    }
    onChange(Array.from(next));
  };

  const clearGroup = (items: readonly PermissionDefinition[]) => {
    if (disabled) return;
    const next = new Set(selectedSet);
    for (const item of items) {
      const reason = getConstraintReason(item, actorCategory, isSystemRole);
      if (
        isSystemRole &&
        actorCategory === "SYSTEM_ADMIN" &&
        MANDATORY_ADMIN_CODES.has(item.code)
      ) {
        continue;
      }
      if (!reason || !next.has(item.code)) {
        next.delete(item.code);
      } else if (actorCategory === "AUDITOR" && !item.readOnlySafe) {
        next.delete(item.code);
      } else if (actorCategory !== "SYSTEM_ADMIN" && item.critical) {
        next.delete(item.code);
      }
    }
    onChange(Array.from(next));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/30 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-foreground">
            Selected Permissions ({selectedCodes.length})
          </span>
          <Badge variant="outline" className="text-[10px]">
            {catalog.length} total available
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {(
            ["ALL", "READ", "CREATE", "UPDATE", "DELETE", "APPROVE", "EXECUTE"] as const
          ).map((type) => (
            <Button
              key={type}
              type="button"
              size="sm"
              variant={actionFilter === type ? "default" : "ghost"}
              className="h-6 px-2 text-[10px]"
              onClick={() => setActionFilter(type)}
            >
              {type}
            </Button>
          ))}
        </div>
      </div>

      {actorCategory === "AUDITOR" ? (
        <FeedbackBanner
          tone="info"
          title="Auditor Read-Only Enforcement"
          description="Roles under the AUDITOR actor category can only hold READ permissions. Mutating, approval, and operational permissions are disabled."
        />
      ) : null}

      <div className="space-y-3">
        {groupedModules.map((group) => {
          const selectedInGroup = group.items.filter((i) =>
            selectedSet.has(i.code),
          ).length;

          return (
            <div
              key={group.module}
              className="rounded-lg border border-border/70 bg-card p-3"
            >
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-2">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-semibold text-foreground">
                    {group.label}
                  </h4>
                  <Badge variant="secondary" className="text-[10px]">
                    {selectedInGroup}/{group.items.length}
                  </Badge>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-6 px-2 text-[11px]"
                    disabled={disabled}
                    onClick={() => selectAllInGroup(group.items)}
                  >
                    Select All
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-[11px]"
                    disabled={disabled}
                    onClick={() => clearGroup(group.items)}
                  >
                    Clear All
                  </Button>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {group.items.map((perm) => {
                  const checked = selectedSet.has(perm.code);
                  const constraint = getConstraintReason(
                    perm,
                    actorCategory,
                    isSystemRole,
                  );
                  const isLocked = Boolean(constraint) || disabled;

                  return (
                    <label
                      key={perm.code}
                      className={`flex items-start gap-2.5 rounded-md border p-2 text-xs transition-colors ${
                        checked
                          ? "border-primary/40 bg-primary/5"
                          : "border-border/60 bg-background/60"
                      } ${isLocked ? "cursor-not-allowed opacity-70" : "cursor-pointer hover:border-primary/40"}`}
                      title={constraint ?? perm.description ?? perm.name}
                    >
                      <Checkbox
                        checked={checked}
                        disabled={isLocked}
                        onCheckedChange={(state) =>
                          toggleCode(perm, Boolean(state))
                        }
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-foreground">
                            {perm.code}
                          </span>
                          <PermissionActionBadge actionType={perm.actionType} />
                          {perm.critical ? (
                            <ShieldAlert
                              className="size-3 text-brand-orange-text"
                              aria-label="Critical permission"
                            />
                          ) : null}
                          {constraint ? (
                            <Lock
                              className="size-3 text-muted-foreground"
                              aria-label={constraint}
                            />
                          ) : null}
                        </div>
                        <p className="text-[11px] leading-snug text-muted-foreground">
                          {perm.name}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

