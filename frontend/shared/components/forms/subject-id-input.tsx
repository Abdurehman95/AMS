"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { assetServiceClient } from "@/services/asset-service";
import type { KeycloakActorUser } from "@/services/keycloak-admin/client";
import { FormField } from "@/shared/components/forms/form-field";

interface SubjectIdInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  helperText?: string;
  required?: boolean;
  error?: string;
  knownSubjects?: readonly string[];
}

interface AssigneeOption {
  value: string;
  label: string;
}

/**
 * Human-friendly staff / actor assignee selector backed by registered Employees
 * (`/api/v1/employees`) and, when SYSTEM_ADMIN, Keycloak actor accounts.
 * Emits the underlying subject identifier transparently without forcing operators
 * to memorize or type raw Keycloak UUIDs.
 */
export function SubjectIdInput({
  id,
  label,
  value,
  onChange,
  placeholder = "Choose from staff directory or click Use mine",
  helperText,
  required = false,
  error,
  knownSubjects = [],
}: SubjectIdInputProps) {
  const { user, roles } = useAuth();
  const isAdmin = roles.includes("SYSTEM_ADMIN");

  const employeesQuery = useQuery({
    queryKey: ["directory", "employees-linked"],
    queryFn: async () => {
      try {
        const res = await assetServiceClient.listEmployees({
          active: true,
          page: 0,
          size: 100,
        });
        return res.data.content ?? [];
      } catch {
        return [];
      }
    },
    staleTime: 60_000,
    retry: false,
  });

  const keycloakUsersQuery = useQuery({
    queryKey: ["directory", "keycloak-users"],
    queryFn: async () => {
      try {
        const res = await fetch("/api/admin/keycloak/users", {
          cache: "no-store",
        });
        if (!res.ok) return [];
        const body = (await res.json()) as { users?: KeycloakActorUser[] };
        return body.users ?? [];
      } catch {
        return [];
      }
    },
    enabled: isAdmin,
    staleTime: 60_000,
    retry: false,
  });

  const options = useMemo<AssigneeOption[]>(() => {
    const byId = new Map<string, string>();

    for (const emp of employeesQuery.data ?? []) {
      if (emp.keycloakUserId) {
        const dept = emp.departmentCode ? ` · ${emp.departmentCode}` : "";
        byId.set(
          emp.keycloakUserId,
          `${emp.fullName} (${emp.employeeCode}${dept})`,
        );
      }
    }

    for (const kc of keycloakUsersQuery.data ?? []) {
      if (!byId.has(kc.id)) {
        const fullName = [kc.firstName, kc.lastName].filter(Boolean).join(" ");
        byId.set(
          kc.id,
          fullName ? `${fullName} (@${kc.username})` : `@${kc.username}`,
        );
      }
    }

    if (user?.id && !byId.has(user.id)) {
      byId.set(
        user.id,
        `${user.name ?? user.username ?? "My Account"} (Current user)`,
      );
    }

    for (const candidate of knownSubjects) {
      if (
        typeof candidate === "string" &&
        candidate.trim().length > 0 &&
        !byId.has(candidate.trim())
      ) {
        byId.set(candidate.trim(), candidate.trim());
      }
    }

    return Array.from(byId.entries()).map(([val, lbl]) => ({
      value: val,
      label: lbl,
    }));
  }, [
    employeesQuery.data,
    keycloakUsersQuery.data,
    knownSubjects,
    user,
  ]);

  const selectedKnownValue = options.some((opt) => opt.value === value)
    ? value
    : "";

  return (
    <FormField
      htmlFor={id}
      label={label}
      required={required}
      error={error}
      helperText={
        helperText ??
        "Select a registered staff member or click Use mine to assign your own account."
      }
    >
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          {options.length > 0 ? (
            <Select
              value={selectedKnownValue}
              onValueChange={(val) => val && onChange(val)}
            >
              <SelectTrigger className="w-full min-w-0 flex-1 sm:min-w-60">
                <SelectValue placeholder="Select registered employee / user..." />
              </SelectTrigger>
              <SelectContent>
                {options.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          {user?.id ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0 text-xs"
              onClick={() => onChange(user.id)}
              title="Assign to your own signed-in account"
            >
              <UserCheck className="size-3.5" aria-hidden="true" />
              <span>Use mine</span>
            </Button>
          ) : null}
        </div>

        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="text-xs"
        />
      </div>
    </FormField>
  );
}
