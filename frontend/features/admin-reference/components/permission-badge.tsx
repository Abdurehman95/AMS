"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type {
  PermissionActionType,
  PermissionDefinition,
} from "@/entities/rbac/model/rbac.types";

const ACTION_BADGE_CLASS: Record<PermissionActionType, string> = {
  READ: "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300",
  CREATE:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
  UPDATE:
    "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300",
  DELETE:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300",
  APPROVE:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  EXECUTE:
    "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300",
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
      className="inline-flex items-center gap-1 rounded-full border border-sky-200/80 bg-sky-50 px-2 py-0.5 font-mono text-[10px] font-medium tracking-tight text-sky-800 dark:border-sky-800/70 dark:bg-sky-950/50 dark:text-sky-200"
    >
      {critical ? (
        <ShieldAlert className="size-2.5 shrink-0 text-amber-600" aria-hidden="true" />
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

