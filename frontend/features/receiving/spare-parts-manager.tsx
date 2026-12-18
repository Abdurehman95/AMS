"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Cog, Plus } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import type {
  SparePart,
  SparePartStatus,
} from "@/entities/maintenance/model/maintenance.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { formatQueryError, resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { FormField } from "@/shared/components/forms/form-field";
import { SearchInput } from "@/shared/components/forms/search-input";
import {
  Pagination,
  usePagination,
} from "@/shared/components/pagination";
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import { useSparePartsQuery } from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

export function SparePartsManager() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canCreate = hasUserPermission(user, "SPARE_PARTS_CREATE");

  const [statusFilter, setStatusFilter] = useState<"ALL" | SparePartStatus>(
    "ALL",
  );
  const [search, setSearch] = useState("");
  const { page, size: pageSize, setPage, setSize: setPageSize } = usePagination(10);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [partCode, setPartCode] = useState("");
  const [partName, setPartName] = useState("");
  const [unitOfMeasure, setUnitOfMeasure] = useState("PCS");
  const [availableQuantity, setAvailableQuantity] = useState("10");
  const [minimumQuantity, setMinimumQuantity] = useState("2");
  const [unitCost, setUnitCost] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const partsQuery = useSparePartsQuery({
    status: statusFilter === "ALL" ? undefined : statusFilter,
    query: search.trim() || undefined,
    page,
    size: pageSize,
  });

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      const res = await maintenanceServiceClient.createSparePart({
        partCode: partCode.trim().toUpperCase(),
        partName: partName.trim(),
        unitOfMeasure: unitOfMeasure.trim(),
        availableQuantity: Number.parseFloat(availableQuantity || "0"),
        minimumQuantity: minimumQuantity.trim()
          ? Number.parseFloat(minimumQuantity)
          : undefined,
        unitCost: unitCost.trim() ? Number.parseFloat(unitCost) : undefined,
        description: description.trim() || undefined,
      });
      setPartCode("");
      setPartName("");
      setDescription("");
      setUnitCost("");
      notify({
        tone: "success",
        title: "Spare part registered",
        description: `${res.data.partCode} — ${res.data.partName} added to stock.`,
      });
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "maintenance", "spare-parts"],
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Failed to register spare part",
        description: msg,
      });
    } finally {
      setSaving(false);
    }
  };

  const columns: readonly DataTableColumn<SparePart>[] = [
    {
      key: "code",
      header: "Part Code",
      cell: (row) => (
        <span className="font-mono text-xs font-semibold">{row.partCode}</span>
      ),
    },
    {
      key: "name",
      header: "Part Name",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.partName}</p>
          {row.description ? (
            <p className="text-xs text-muted-foreground">{row.description}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "qty",
      header: "Available / Min",
      cell: (row) => {
        const low =
          row.minimumQuantity !== null &&
          row.availableQuantity <= row.minimumQuantity;
        return (
          <div className="font-mono text-xs">
            <span className={low ? "font-semibold text-destructive" : ""}>
              {row.availableQuantity} {row.unitOfMeasure}
            </span>
            {row.minimumQuantity !== null ? (
              <span className="text-muted-foreground">
                {" "}
                (min {row.minimumQuantity})
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "cost",
      header: "Unit Cost",
      cell: (row) => (
        <span className="font-mono text-xs">
          {row.unitCost !== null ? row.unitCost.toLocaleString() : "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => <WorkflowStatusBadge status={row.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Spare parts error"
          description={errorMsg}
        />
      ) : null}

      {canCreate ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Cog className="size-4 text-primary" aria-hidden="true" />
              <span>Register Internal Spare Part</span>
            </CardTitle>
            <CardDescription>
              Adds workshop spare parts (`POST /api/v1/maintenance/spare-parts`) available for technician material consumption.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleCreate}
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              <FormField htmlFor="sp-code" label="Part Code" required>
                <Input
                  id="sp-code"
                  value={partCode}
                  onChange={(e) => setPartCode(e.target.value)}
                  maxLength={50}
                  placeholder="SP-SSD-512"
                  required
                />
              </FormField>
              <FormField htmlFor="sp-name" label="Part Name" required>
                <Input
                  id="sp-name"
                  value={partName}
                  onChange={(e) => setPartName(e.target.value)}
                  maxLength={150}
                  placeholder="NVMe SSD 512GB"
                  required
                />
              </FormField>
              <FormField htmlFor="sp-uom" label="Unit of Measure" required>
                <Input
                  id="sp-uom"
                  value={unitOfMeasure}
                  onChange={(e) => setUnitOfMeasure(e.target.value)}
                  maxLength={30}
                  placeholder="PCS"
                  required
                />
              </FormField>
              <FormField htmlFor="sp-qty" label="Initial Quantity" required>
                <Input
                  id="sp-qty"
                  type="number"
                  min={0}
                  step="0.01"
                  value={availableQuantity}
                  onChange={(e) => setAvailableQuantity(e.target.value)}
                  required
                />
              </FormField>
              <FormField htmlFor="sp-min" label="Minimum Stock Alert">
                <Input
                  id="sp-min"
                  type="number"
                  min={0}
                  step="0.01"
                  value={minimumQuantity}
                  onChange={(e) => setMinimumQuantity(e.target.value)}
                />
              </FormField>
              <FormField htmlFor="sp-cost" label="Unit Cost">
                <Input
                  id="sp-cost"
                  type="number"
                  min={0}
                  step="0.01"
                  value={unitCost}
                  onChange={(e) => setUnitCost(e.target.value)}
                />
              </FormField>
              <FormField
                htmlFor="sp-desc"
                label="Description"
                className="sm:col-span-2"
              >
                <Textarea
                  id="sp-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={1}
                />
              </FormField>
              <div className="sm:col-span-2 lg:col-span-4">
                <Button type="submit" disabled={saving}>
                  <Plus className="size-4" aria-hidden="true" />
                  <span>{saving ? "Registering..." : "Register Spare Part"}</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Internal Spare Parts Stock</CardTitle>
            <CardDescription>
              Authoritative quantities decremented automatically when workshop technicians record material consumption.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v as "ALL" | SparePartStatus);
                setPage(0);
              }}
            >
              <SelectTrigger className="w-full sm:w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All</SelectItem>
                <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                <SelectItem value="INACTIVE">INACTIVE</SelectItem>
              </SelectContent>
            </Select>
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(0);
              }}
              placeholder="Search part code or name..."
              className="w-full sm:w-56"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={partsQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            loading={partsQuery.isLoading}
            error={
              partsQuery.isError ? formatQueryError(partsQuery.error) : null
            }
            onRetry={() => void partsQuery.refetch()}
            emptyTitle="No spare parts registered"
            emptyDescription="Register a spare part above to support internal workshop repairs."
          />
          <Pagination
            page={page}
            pageSize={pageSize}
            totalPages={partsQuery.data?.totalPages ?? 0}
            totalElements={partsQuery.data?.totalElements ?? 0}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="spare parts"
            isLoading={partsQuery.isFetching}
          />
        </CardContent>
      </Card>
    </div>
  );
}