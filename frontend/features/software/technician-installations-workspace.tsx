"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Laptop, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  InstallationComplianceStatus,
  SoftwareInstallation,
} from "@/entities/software/model/software.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import {
  formatQueryError,
  resolveErrorMessage,
} from "@/features/dashboards/shared/format-error";
import { softwareServiceClient } from "@/services/software-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { FormField } from "@/shared/components/forms/form-field";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import { Pagination, usePagination } from "@/shared/components/pagination";
import {
  useAssetsQuery,
  useLicenseAllocationsQuery,
  useSoftwareInstallationsQuery,
  useSoftwareProductsQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

export function TechnicianInstallationsWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canManageInstalls = hasUserPermission(user, "SOFTWARE_INSTALL_MANAGE");

  const pag = usePagination(10);
  const [complianceFilter, setComplianceFilter] = useState<
    "ALL" | InstallationComplianceStatus
  >("ALL");

  const [assetId, setAssetId] = useState("");
  const [productId, setProductId] = useState("");
  const [allocationId, setAllocationId] = useState("NONE");
  const [version, setVersion] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const assetsQuery = useAssetsQuery({ page: 0, size: 100 });
  const productsQuery = useSoftwareProductsQuery({
    active: true,
    page: 0,
    size: 100,
  });
  const activeAllocationsQuery = useLicenseAllocationsQuery({
    status: "ACTIVE",
    page: 0,
    size: 100,
  });
  const installationsQuery = useSoftwareInstallationsQuery({
    complianceStatus:
      complianceFilter === "ALL" ? undefined : complianceFilter,
    page: pag.page,
    size: pag.size,
  });

  const eligibleAssets = (assetsQuery.data?.content ?? []).filter(
    (a) => a.status !== "DISPOSED" && a.status !== "PENDING_DISPOSAL",
  );
  const products = productsQuery.data?.content ?? [];
  const activeAllocations = activeAllocationsQuery.data?.content ?? [];

  const handleInstall = async (e: FormEvent) => {
    e.preventDefault();
    if (!assetId || !productId) {
      setErrorMsg("Select a hardware asset and software product.");
      return;
    }
    setErrorMsg(null);
    setSaving(true);
    try {
      const res = await softwareServiceClient.recordInstallation({
        assetId: Number(assetId),
        softwareProductId: Number(productId),
        licenseAllocationId:
          allocationId !== "NONE" ? Number(allocationId) : undefined,
        installedVersion: version.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setVersion("");
      setNotes("");
      setAllocationId("NONE");
      notify({
        tone:
          res.data.complianceStatus === "REVIEW_REQUIRED" ? "warning" : "success",
        title: "Software installation logged",
        description:
          res.data.complianceStatus === "REVIEW_REQUIRED"
            ? "Unlinked installation flagged REVIEW REQUIRED for Asset Officer / Auditor check."
            : "Installation recorded as COMPLIANT.",
      });
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "software"],
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Failed to record installation",
        description: msg,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (inst: SoftwareInstallation) => {
    setErrorMsg(null);
    try {
      await softwareServiceClient.removeInstallation(
        inst.id,
        "Removed during IT support / workshop servicing",
      );
      notify({
        tone: "info",
        title: "Installation marked REMOVED",
        description: `${inst.productName} removed from ${inst.assetTag}.`,
      });
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "software"],
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Removal failed",
        description: msg,
      });
    }
  };

  const columns: readonly DataTableColumn<SoftwareInstallation>[] = [
    {
      key: "asset",
      header: "Hardware Asset",
      cell: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold">{r.assetTag}</p>
          <p className="text-xs text-muted-foreground">{r.assetName}</p>
        </div>
      ),
    },
    {
      key: "product",
      header: "Installed Software",
      cell: (r) => (
        <div>
          <p className="font-medium">{r.productName}</p>
          <p className="text-xs text-muted-foreground">
            {r.publisher} {r.installedVersion ? `· v${r.installedVersion}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "compliance",
      header: "Compliance",
      cell: (r) => (
        <StatusBadge
          label={r.complianceStatus.replaceAll("_", " ")}
          tone={
            r.complianceStatus === "COMPLIANT"
              ? "success"
              : r.complianceStatus === "REVIEW_REQUIRED"
                ? "warning"
                : "neutral"
          }
        />
      ),
    },
    {
      key: "actions",
      header: "Action",
      cell: (r) =>
        canManageInstalls && r.status === "INSTALLED" ? (
          <ConfirmationDialog
            title={`Mark ${r.productName} removed from ${r.assetTag}?`}
            description="Sets installation status to REMOVED and preserves technical service history."
            confirmLabel="Remove"
            destructive
            onConfirm={() => void handleRemove(r)}
            trigger={
              <Button type="button" size="xs" variant="outline">
                <Trash2 className="size-3" aria-hidden="true" />
                <span>Remove</span>
              </Button>
            }
          />
        ) : (
          <StatusBadge label={r.status} tone="neutral" />
        ),
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Software installation notice"
          description={errorMsg}
        />
      ) : null}

      {canManageInstalls ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Laptop className="size-4 text-primary" aria-hidden="true" />
              <span>Record Software Installation on Hardware</span>
            </CardTitle>
            <CardDescription>
              IT Support Technicians record software installed/re-imaged during hardware provisioning or maintenance. Unlinked commercial software is flagged `REVIEW REQUIRED` without granting license entitlements.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleInstall} className="grid gap-3 md:grid-cols-4">
              <FormField htmlFor="tech-asset" label="Hardware Asset" required>
                <Select value={assetId} onValueChange={(v) => v && setAssetId(v)}>
                  <SelectTrigger id="tech-asset">
                    <SelectValue placeholder="Select asset">
                      {(val) => {
                        const found = eligibleAssets.find(
                          (a) => String(a.id) === String(val),
                        );
                        return found ? `${found.assetTag} — ${found.name}` : "Select asset";
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {eligibleAssets.map((a) => (
                      <SelectItem key={a.id} value={String(a.id)}>
                        {a.assetTag} — {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField htmlFor="tech-prod" label="Software Product" required>
                <Select value={productId} onValueChange={(v) => v && setProductId(v)}>
                  <SelectTrigger id="tech-prod">
                    <SelectValue placeholder="Select software">
                      {(val) => {
                        const found = products.find(
                          (p) => String(p.id) === String(val),
                        );
                        return found ? `${found.productCode} — ${found.name}` : "Select software";
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {products.map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>
                        {p.productCode} — {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField htmlFor="tech-alloc" label="Seat Allocation (If Assigned)">
                <Select value={allocationId} onValueChange={(v) => v && setAllocationId(v)}>
                  <SelectTrigger id="tech-alloc">
                    <SelectValue>
                      {(val) => {
                        if (val === "NONE") return "Unlinked (Flags Compliance Review)";
                        const found = activeAllocations.find(
                          (al) => String(al.id) === String(val),
                        );
                        return found
                          ? `#${found.id} ${found.licenseCode}`
                          : "Unlinked (Flags Compliance Review)";
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Unlinked (Flags Compliance Review)</SelectItem>
                    {activeAllocations.map((al) => (
                      <SelectItem key={al.id} value={String(al.id)}>
                        #{al.id} {al.licenseCode} ({al.employeeName ?? al.assetTag})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField htmlFor="tech-ver" label="Installed Version">
                <Input
                  id="tech-ver"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  placeholder="24H2 / 26.01"
                />
              </FormField>
              <FormField htmlFor="tech-notes" label="Work Order / Imaging Note" className="md:col-span-3">
                <Input
                  id="tech-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="OS re-image or approved software setup ticket note"
                />
              </FormField>
              <div className="flex items-end">
                <Button type="submit" disabled={saving} className="w-full">
                  <Plus className="size-4" aria-hidden="true" />
                  <span>{saving ? "Saving..." : "Record Installation"}</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">
            Hardware Software Installations
          </CardTitle>
          <Select
            value={complianceFilter}
            onValueChange={(v) => {
              if (v) {
                setComplianceFilter(v as "ALL" | InstallationComplianceStatus);
                pag.setPage(0);
              }
            }}
          >
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All States</SelectItem>
              <SelectItem value="COMPLIANT">COMPLIANT</SelectItem>
              <SelectItem value="REVIEW_REQUIRED">REVIEW_REQUIRED</SelectItem>
              <SelectItem value="REMOVED">REMOVED</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={installationsQuery.data?.content ?? []}
            rowKey={(r) => String(r.id)}
            isLoading={installationsQuery.isLoading}
            errorMessage={
              installationsQuery.isError
                ? formatQueryError(installationsQuery.error)
                : null
            }
            emptyTitle="No installations tracked"
            emptyDescription="Installations logged by IT technicians will appear here."
          />
          <Pagination
            page={pag.page}
            pageSize={pag.size}
            totalPages={installationsQuery.data?.totalPages ?? 0}
            totalElements={installationsQuery.data?.totalElements ?? 0}
            onPageChange={pag.setPage}
            onPageSizeChange={pag.setSize}
            itemLabel="installations"
          />
        </CardContent>
      </Card>
    </div>
  );
}

