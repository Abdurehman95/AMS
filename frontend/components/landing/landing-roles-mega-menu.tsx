"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AssetraRoleItem {
  name: string;
  description: string;
}

export const ASSETRA_ROLES_COLUMN_ONE: readonly AssetraRoleItem[] = [
  {
    name: "System Administrator",
    description:
      "Manage system users, departments, role assignments, and organizational access configurations.",
  },
  {
    name: "Store Officer",
    description:
      "Manage IT inventory receiving, stock records, and the initial handling of purchased or donated equipment.",
  },
  {
    name: "Asset Officer",
    description:
      "Register hardware assets, manage assignments and transfers, track asset lifecycles, and coordinate maintenance requests.",
  },
  {
    name: "Department Custodian",
    description:
      "Monitor assigned IT resources, maintain asset accountability, and submit maintenance and other permitted requests.",
  },
] as const;

export const ASSETRA_ROLES_COLUMN_TWO: readonly AssetraRoleItem[] = [
  {
    name: "Workshop Technician",
    description:
      "Inspect assigned equipment, diagnose technical problems, perform internal repairs, and document maintenance activities.",
  },
  {
    name: "Authorized Manager",
    description:
      "Review and approve restricted operations, including asset transfers and other approval-based business processes.",
  },
  {
    name: "Auditor",
    description:
      "Review authorized asset records, operational activities, historical changes, and accountability information.",
  },
] as const;

export const ASSETRA_ALL_ROLES: readonly AssetraRoleItem[] = [
  ...ASSETRA_ROLES_COLUMN_ONE,
  ...ASSETRA_ROLES_COLUMN_TWO,
];

interface RolesMegaMenuPanelProps {
  onNavigate?: () => void;
}

function RoleListColumn({ roles }: { roles: readonly AssetraRoleItem[] }) {
  return (
    <div className="space-y-6">
      {roles.map((role) => (
        <div key={role.name} className="space-y-1.5">
          <h3 className="text-[15.5px] leading-snug font-semibold text-[#04264A] dark:text-white">
            {role.name}
          </h3>
          <p className="max-w-[34ch] text-[13.5px] leading-relaxed text-[#4E5867] dark:text-slate-300">
            {role.description}
          </p>
        </div>
      ))}
    </div>
  );
}

export function RolesMegaMenuPanel({ onNavigate }: RolesMegaMenuPanelProps) {
  return (
    <div
      role="region"
      aria-label="Assetra user roles"
      className="grid grid-cols-1 gap-8 md:grid-cols-12 md:gap-8 lg:gap-10"
    >
      {/* Left introductory card */}
      <div className="flex flex-col justify-between rounded-2xl bg-[#F3F5F8] p-6 dark:bg-slate-800/80 md:col-span-4 lg:p-7">
        <div className="space-y-3">
          <h2 className="text-[18px] leading-snug font-semibold text-[#04264A] dark:text-white">
            Who We Serve
          </h2>
          <p className="text-[13.5px] leading-relaxed text-[#4E5867] dark:text-slate-300">
            Assetra brings every IT management responsibility together in one
            centralized platform, giving teams the tools they need to manage
            resources, maintain accountability, and streamline operations.
          </p>
        </div>

        <div className="pt-6">
          <Link
            href="/features"
            onClick={onNavigate}
            className="inline-flex items-center justify-center rounded-lg border-[1.5px] border-[#04264A] bg-transparent px-5 py-2.5 text-[14px] font-semibold text-[#04264A] transition-colors duration-150 hover:border-[#F58220] hover:bg-[#F58220] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F58220] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3F5F8] dark:border-sky-400 dark:text-sky-300 dark:hover:border-[#F58220] dark:hover:bg-[#F58220] dark:hover:text-white"
          >
            Explore Assetra
          </Link>
        </div>
      </div>

      {/* Right two role columns directly on white surface */}
      <div className="py-1 md:col-span-4">
        <RoleListColumn roles={ASSETRA_ROLES_COLUMN_ONE} />
      </div>
      <div className="py-1 md:col-span-4">
        <RoleListColumn roles={ASSETRA_ROLES_COLUMN_TWO} />
      </div>
    </div>
  );
}

interface MobileRolesAccordionProps {
  onNavigate?: () => void;
}

export function MobileRolesAccordion({ onNavigate }: MobileRolesAccordionProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-[50px]">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls="mobile-roles-panel"
        onClick={() => setExpanded((prev) => !prev)}
        className={cn(
          "flex w-full items-center justify-between rounded-[50px] px-4 py-2.5 text-left text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0756A5]",
          expanded
            ? "bg-[#EEF5FC] font-semibold text-[#04264A] dark:bg-slate-800 dark:text-white"
            : "font-medium text-[#252B35] hover:bg-[#F3F5F8] dark:text-slate-200 dark:hover:bg-slate-800/70 dark:hover:text-white",
        )}
      >
        <span>Roles</span>
        <ChevronDown
          className={cn(
            "size-4 transition-transform duration-200 motion-reduce:transition-none",
            expanded && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {expanded ? (
        <div
          id="mobile-roles-panel"
          className="mt-2 space-y-4 rounded-2xl border border-[#E5E9F0] bg-[#FAFBFD] p-4 dark:border-slate-700 dark:bg-slate-800/80"
        >
          {ASSETRA_ALL_ROLES.map((role) => (
            <div key={role.name} className="space-y-1">
              <h3 className="text-[13.5px] font-semibold text-[#04264A] dark:text-white">
                {role.name}
              </h3>
              <p className="text-[12.5px] leading-relaxed text-[#4E5867] dark:text-slate-300">
                {role.description}
              </p>
            </div>
          ))}
          <div className="border-t border-[#E5E9F0] pt-3 dark:border-slate-700">
            <Link
              href="/features"
              onClick={onNavigate}
              className="inline-flex w-full items-center justify-center rounded-[50px] border border-[#04264A] px-4 py-2 text-[13px] font-semibold text-[#04264A] transition-colors hover:border-[#F58220] hover:bg-[#F58220] hover:text-white dark:border-sky-400 dark:text-sky-300 dark:hover:border-[#F58220] dark:hover:bg-[#F58220] dark:hover:text-white"
            >
              Explore Assetra
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

