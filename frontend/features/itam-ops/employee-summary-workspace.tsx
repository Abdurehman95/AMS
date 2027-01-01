"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { UserCheck } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { assetServiceClient } from "@/services/asset-service";
import { itamOpsServiceClient } from "@/services/itam-ops-service";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { FormField } from "@/shared/components/forms/form-field";

interface EmployeeSummaryWorkspaceProps {
  mode: "officer" | "custodian" | "auditor";
}

export function EmployeeSummaryWorkspace({
  mode,
}: EmployeeSummaryWorkspaceProps) {
  const [selectedSubjectId, setSelectedSubjectId] = useState("");

  const custodiansQuery = useQuery({
    queryKey: ["itam-ops", "custodians-for-summary"],
    enabled: mode !== "custodian",
    queryFn: async () => {
      const res = await assetServiceClient.listCustodians({
        page: 0,
        size: 100,
      });
      return res.data;
    },
  });

  const summaryQuery = useQuery({
    queryKey: [
      "itam-ops",
      "employee-asset-summary",
      mode === "custodian" ? "me" : selectedSubjectId,
    ],
    enabled: mode === "custodian" || Boolean(selectedSubjectId),
    queryFn: async () => {
      const res =
        mode === "custodian"
          ? await itamOpsServiceClient.getMyAssetSummary()
          : await itamOpsServiceClient.getEmployeeAssetSummary(
              selectedSubjectId,
            );
      return res.data;
    },
  });

  const summary = summaryQuery.data;

  return (
    <div className="space-y-6">
      {mode !== "custodian" ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserCheck className="size-4 text-[#04264A]" />
              <span>Inspect Employee Holdings</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <FormField label="Select Custodian / Employee">
              <Select
                value={selectedSubjectId}
                onValueChange={(v) => setSelectedSubjectId(v ?? "")}
              >
                <SelectTrigger className="max-w-lg">
                  <SelectValue placeholder="Choose custodian to inspect summary" />
                </SelectTrigger>
                <SelectContent>
                  {(custodiansQuery.data?.content ?? []).map((c) => (
                    <SelectItem key={c.keycloakUserId} value={c.keycloakUserId}>
                      {c.fullName} ({c.employeeCode}) —{" "}
                      {c.departmentName ?? "No dept"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </CardContent>
        </Card>
      ) : null}

      {summaryQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">
          Loading consolidated employee summary...
        </p>
      ) : summaryQuery.isError ? (
        <FeedbackBanner
          tone="destructive"
          title="Unable to load asset summary"
          description={resolveErrorMessage(summaryQuery.error)}
        />
      ) : summary ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Employee</CardDescription>
                <CardTitle className="text-base">{summary.fullName}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {summary.departmentName ?? "Unassigned"} ·{" "}
                {summary.employeeCode ?? summary.keycloakUserId}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Active Hardware</CardDescription>
                <CardTitle className="text-2xl text-[#04264A]">
                  {summary.activeHardwareAssignments.length}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Historical returned: {summary.historicalAssignments.length}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Software Seats</CardDescription>
                <CardTitle className="text-2xl text-[#04264A]">
                  {summary.activeLicenseAllocations.length}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Released seats: {summary.releasedLicenseAllocations.length}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Issued Accessories</CardDescription>
                <CardTitle className="text-2xl text-[#F58220]">
                  {summary.assignedAccessories.reduce(
                    (acc, item) => acc + item.netQuantity,
                    0,
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Across {summary.assignedAccessories.length} item SKU(s)
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Current Hardware Holdings
                </CardTitle>
              </CardHeader>
              <CardContent>
                {summary.activeHardwareAssignments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No active or pending hardware assignments.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#DCE2EA] text-sm">
                    {summary.activeHardwareAssignments.map((a) => (
                      <li
                        key={a.id}
                        className="flex items-center justify-between py-2.5"
                      >
                        <div>
                          <p className="font-semibold text-[#252B35]">
                            {a.assetTag} — {a.assetName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {a.departmentCode} · Assigned{" "}
                            {new Date(a.assignedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <StatusBadge
                          tone={a.status === "ACTIVE" ? "success" : "warning"}
                          label={a.status}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Current Software Seats & Accessories
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {summary.activeLicenseAllocations.length === 0 &&
                summary.assignedAccessories.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No active software seats or accessory holdings.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#DCE2EA] text-sm">
                    {summary.activeLicenseAllocations.map((la) => (
                      <li
                        key={`lic-${la.id}`}
                        className="flex items-center justify-between py-2"
                      >
                        <div>
                          <p className="font-semibold text-[#252B35]">
                            {la.productName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {la.licenseCode}
                          </p>
                        </div>
                        <StatusBadge tone="info" label="LICENSE" />
                      </li>
                    ))}
                    {summary.assignedAccessories.map((acc) => (
                      <li
                        key={`acc-${acc.inventoryItemId}`}
                        className="flex items-center justify-between py-2"
                      >
                        <div>
                          <p className="font-semibold text-[#252B35]">
                            {acc.name}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">
                            {acc.sku}
                          </p>
                        </div>
                        <span className="font-semibold text-[#04264A]">
                          {acc.netQuantity} {acc.unitOfMeasure}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  );
}

