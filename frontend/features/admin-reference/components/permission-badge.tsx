"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type {
  PermissionActionType,
  PermissionDefinition,
} from "@/entities/rbac/model/rbac.types";

const ACTION_BADGE_CLASS: Record<PermissionActionType, string> = {
  READ: "border-border bg-muted text-foreground/80",
  CREATE: "border-success/35 bg-success/10 text-success",
  UPDATE: "border-primary/35 bg-primary/10 text-primary",
  DELETE: "border-destructive/35 bg-destructive/10 text-destructive",
  APPROVE:
    "border-brand-orange/45 bg-brand-orange/14 text-brand-orange-text",
  EXECUTE: "border-primary/40 bg-accent text-accent-foreground",
};

export function PermissionActionBadge({
  actionType,
}: {
  actionType: PermissionActionType;
}) {
  return (
    <span
      className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide ${ACTION_BADGE_CLASS[actionType]}`}
    >
      {actionType}
    </span>
  );
}

export function PermissionBadge({
  code,
  actionType,
  title,
  critical = false,
}: {
  code: string;
  actionType?: PermissionActionType;
  title?: string;
  critical?: boolean;
}) {
  return (
    <Badge
      variant="secondary"
      title={title}
      className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/8 px-2 py-0.5 font-mono text-[10px] font-medium tracking-tight text-primary"
    >
      {critical ? (
        <ShieldAlert
          className="size-2.5 shrink-0 text-brand-orange-text"
          aria-hidden="true"
        />
      ) : null}
      <span>{code}</span>
      {actionType ? (
        <span className="ml-0.5 text-[9px] font-sans uppercase opacity-70">
          · {actionType}
        </span>
      ) : null}
    </Badge>
  );
}

export function PermissionBadgeList({
  permissions,
  permissionDetails,
  initialLimit = 6,
}: {
  permissions: readonly string[];
  permissionDetails?: readonly PermissionDefinition[];
  initialLimit?: number;
}) {
  const [expanded, setExpanded] = useState(false);

  if (permissions.length === 0) {
    return (
      <span className="text-xs italic text-muted-foreground">
        No permissions granted
      </span>
    );
  }

  const detailMap = new Map(
    (permissionDetails ?? []).map((p) => [p.code, p]),
  );

  const visible = expanded ? permissions : permissions.slice(0, initialLimit);
  const hiddenCount = Math.max(0, permissions.length - initialLimit);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1.5">
        {visible.map((code) => {
          const detail = detailMap.get(code);
          return (
            <PermissionBadge
              key={code}
              code={code}
              critical={detail?.critical}
              title={
                detail
                  ? `${detail.name} (${detail.actionType}): ${detail.description ?? ""}`
                  : code
              }
            />
          );
        })}
      </div>
      {hiddenCount > 0 ? (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
        >
          {expanded ? (
            <>
              <ChevronUp className="size-3" aria-hidden="true" />
              <span>Show Less</span>
            </>
          ) : (
            <>
              <ChevronDown className="size-3" aria-hidden="true" />
              <span>Show More (+{hiddenCount})</span>
            </>
          )}
        </button>
      ) : null}
    </div>
  );
}

