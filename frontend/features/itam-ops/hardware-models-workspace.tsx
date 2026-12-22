"use client";

import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, CheckCircle2, Cpu, Edit3, Plus, Trash2 } from "lucide-react";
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
  CreateHardwareModelPayload,
  HardwareModel,
} from "@/entities/itam-ops/model/itam-ops.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { itamOpsServiceClient } from "@/services/itam-ops-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { FormField } from "@/shared/components/forms/form-field";
import { SearchInput } from "@/shared/components/forms/search-input";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import { Pagination, usePagination } from "@/shared/components/pagination";
import { useCategoriesQuery } from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

interface HardwareModelsWorkspaceProps {
  readOnly?: boolean;
}

export function HardwareModelsWorkspace({
  readOnly = false,
}: HardwareModelsWorkspaceProps) {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const canManage =
    !readOnly && hasUserPermission(user, "HARDWARE_MODEL_MANAGE");

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");
  const { page, size: pageSize, setPage, setSize: setPageSize } =
    usePagination(10);

  const [editing, setEditing] = useState<HardwareModel | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<HardwareModel | null>(
    null,
  );
  const [confirmDelete, setConfirmDelete] = useState<HardwareModel | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "destructive";
    title: string;
    message: string;
  } | null>(null);

  const [form, setForm] = useState({
    modelCode: "",
    modelName: "",
    manufacturer: "",
    categoryId: "",
    productNumber: "",
    defaultProcessor: "",
    defaultRamSpec: "",
    defaultStorageSpec: "",
    defaultOperatingSystem: "",
    defaultWarrantyMonths: "36",
    description: "",
  });

  const categoriesQuery = useCategoriesQuery({ size: 100 });
  const hardwareCategories = (categoriesQuery.data?.content ?? []).filter(
    (c) => c.categoryType !== "SOFTWARE" && c.active,
  );

  const modelsQuery = useQuery({
    queryKey: [
      "itam-ops",
      "hardware-models",
      { page, pageSize, search, activeFilter },
    ],
    queryFn: async () => {
      const res = await itamOpsServiceClient.listHardwareModels({
        page,
        size: pageSize,
        query: search.trim() || undefined,
        active:
          activeFilter === "ALL" ? undefined : activeFilter === "ACTIVE",
      });
      return res.data;
    },
  });

  const resetForm = () => {
    setEditing(null);
    setForm({
      modelCode: "",
      modelName: "",
      manufacturer: "",
      categoryId: "",
      productNumber: "",
      defaultProcessor: "",
      defaultRamSpec: "",
      defaultStorageSpec: "",
      defaultOperatingSystem: "",
      defaultWarrantyMonths: "36",
      description: "",
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    if (
      (!editing && !form.modelCode.trim()) ||
      !form.modelName.trim() ||
      !form.manufacturer.trim() ||
      !form.categoryId
    ) {
      setFeedback({
        tone: "destructive",
        title: "Missing required fields",
        message:
          "Model code, model name, manufacturer, and hardware category are required.",
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const warrantyMonths = form.defaultWarrantyMonths.trim()
        ? Number(form.defaultWarrantyMonths)
        : undefined;
      if (editing) {
        await itamOpsServiceClient.updateHardwareModel(editing.id, {
          modelName: form.modelName.trim(),
          manufacturer: form.manufacturer.trim(),
          categoryId: Number(form.categoryId),
          productNumber: form.productNumber.trim() || undefined,
          defaultProcessor: form.defaultProcessor.trim() || undefined,
          defaultRamSpec: form.defaultRamSpec.trim() || undefined,
          defaultStorageSpec: form.defaultStorageSpec.trim() || undefined,
          defaultOperatingSystem:
            form.defaultOperatingSystem.trim() || undefined,
          defaultWarrantyMonths: warrantyMonths,
          description: form.description.trim() || undefined,
        });
        notify({
          tone: "success",
          title: "Hardware model updated",
          description: `${form.modelName} saved. Existing assets keep their individual values.`,
        });
      } else {
        const payload: CreateHardwareModelPayload = {
          modelCode: form.modelCode.trim().toUpperCase(),
          modelName: form.modelName.trim(),
          manufacturer: form.manufacturer.trim(),
          categoryId: Number(form.categoryId),
          productNumber: form.productNumber.trim() || undefined,
          defaultProcessor: form.defaultProcessor.trim() || undefined,
          defaultRamSpec: form.defaultRamSpec.trim() || undefined,
          defaultStorageSpec: form.defaultStorageSpec.trim() || undefined,
          defaultOperatingSystem:
            form.defaultOperatingSystem.trim() || undefined,
          defaultWarrantyMonths: warrantyMonths,
          description: form.description.trim() || undefined,
        };
        await itamOpsServiceClient.createHardwareModel(payload);
        notify({
          tone: "success",
          title: "Hardware model created",
          description: `${payload.modelName} is ready for asset registration.`,
        });
      }
      resetForm();
      await queryClient.invalidateQueries({
        queryKey: ["itam-ops", "hardware-models"],
      });
    } catch (err) {
      setFeedback({
        tone: "destructive",
        title: "Save failed",
        message: resolveErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async () => {
    if (!confirmToggle) return;
    setSubmitting(true);
    try {
      if (confirmToggle.active) {
        await itamOpsServiceClient.deactivateHardwareModel(confirmToggle.id);
      } else {
        await itamOpsServiceClient.activateHardwareModel(confirmToggle.id);
      }
      notify({
        tone: "success",
        title: confirmToggle.active
          ? "Hardware model deactivated"
          : "Hardware model activated",
        description: `${confirmToggle.modelName} updated.`,
      });
      setConfirmToggle(null);
      await queryClient.invalidateQueries({
        queryKey: ["itam-ops", "hardware-models"],
      });
    } catch (err) {
      notify({
        tone: "destructive",
        title: "Action failed",
        description: resolveErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setSubmitting(true);
    try {
      await itamOpsServiceClient.deleteHardwareModel(confirmDelete.id);
      notify({
        tone: "success",
        title: "Hardware model deleted",
        description: `${confirmDelete.modelName} removed.`,
      });
      setConfirmDelete(null);
      await queryClient.invalidateQueries({
        queryKey: ["itam-ops", "hardware-models"],
      });
    } catch (err) {
      notify({
        tone: "destructive",
        title: "Delete blocked",
        description: resolveErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const columns: DataTableColumn<HardwareModel>[] = [
    {
      key: "code",
      header: "Model",
      cell: (row) => (
        <div>
          <p className="font-semibold text-[#252B35]">{row.modelName}</p>
          <p className="font-mono text-xs text-[#0756A5]">
            {row.modelCode}
            {row.productNumber ? ` · ${row.productNumber}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "manufacturer",
      header: "Manufacturer & Category",
      cell: (row) => (
        <div className="text-xs">
          <p className="font-medium text-[#252B35]">{row.manufacturer}</p>
          <p className="text-muted-foreground">{row.categoryName}</p>
        </div>
      ),
    },
    {
      key: "specs",
      header: "Default Specs",
      cell: (row) => (
        <div className="space-y-0.5 text-xs text-muted-foreground">
          <p>
            {[row.defaultProcessor, row.defaultRamSpec, row.defaultStorageSpec]
              .filter(Boolean)
              .join(" · ") || "—"}
          </p>
          <p>
            Warranty:{" "}
            {row.defaultWarrantyMonths != null
              ? `${row.defaultWarrantyMonths} mo`
              : "—"}
          </p>
        </div>
      ),
    },
    {
      key: "linked",
      header: "Linked Assets",
      cell: (row) => (
        <span className="font-semibold text-[#0756A5]">
          {row.linkedAssetCount}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <StatusBadge
          tone={row.active ? "success" : "neutral"}
          label={row.active ? "ACTIVE" : "INACTIVE"}
        />
      ),
    },
    ...(canManage
      ? [
          {
            key: "actions",
            header: "Actions",
            cell: (row: HardwareModel) => (
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditing(row);
                    setForm({
                      modelCode: row.modelCode,
                      modelName: row.modelName,
                      manufacturer: row.manufacturer,
                      categoryId: String(row.categoryId),
                      productNumber: row.productNumber ?? "",
                      defaultProcessor: row.defaultProcessor ?? "",
                      defaultRamSpec: row.defaultRamSpec ?? "",
                      defaultStorageSpec: row.defaultStorageSpec ?? "",
                      defaultOperatingSystem: row.defaultOperatingSystem ?? "",
                      defaultWarrantyMonths:
                        row.defaultWarrantyMonths != null
                          ? String(row.defaultWarrantyMonths)
                          : "",
                      description: row.description ?? "",
                    });
                  }}
                >
                  <Edit3 className="mr-1 size-3.5" />
                  Edit
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setConfirmToggle(row)}
                >
                  {row.active ? (
                    <>
                      <Ban className="mr-1 size-3.5" />
                      Deactivate
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="mr-1 size-3.5" />
                      Activate
                    </>
                  )}
                </Button>
                {row.linkedAssetCount === 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="text-destructive"
                    onClick={() => setConfirmDelete(row)}
                  >
                    <Trash2 className="mr-1 size-3.5" />
                    Delete
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      {feedback ? (
        <FeedbackBanner
          tone={feedback.tone}
          title={feedback.title}
          description={feedback.message}
        />
      ) : null}

      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Cpu className="size-4 text-[#0756A5]" />
              <span>
                {editing
                  ? `Edit Hardware Model — ${editing.modelCode}`
                  : "Register Reusable Hardware Model"}
              </span>
            </CardTitle>
            <CardDescription>
              Define standard hardware model templates reused across physical
              asset registrations. Editing a template does not overwrite
              existing physical asset records.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <FormField label="Model Code" required>
                  <Input
                    value={form.modelCode}
                    disabled={Boolean(editing)}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, modelCode: e.target.value }))
                    }
                    placeholder="e.g. MOD-LAT5440"
                  />
                </FormField>
                <FormField label="Model Name" required>
                  <Input
                    value={form.modelName}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, modelName: e.target.value }))
                    }
                    placeholder="e.g. Dell Latitude 5440"
                  />
                </FormField>
                <FormField label="Manufacturer" required>
                  <Input
                    value={form.manufacturer}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, manufacturer: e.target.value }))
                    }
                    placeholder="e.g. Dell"
                  />
                </FormField>
                <FormField label="Hardware Category" required>
                  <Select
                    value={form.categoryId}
                    onValueChange={(val) =>
                      setForm((p) => ({ ...p, categoryId: val ?? "" }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {hardwareCategories.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.name} ({c.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <FormField label="Product / Part Number">
                  <Input
                    value={form.productNumber}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, productNumber: e.target.value }))
                    }
                    placeholder="e.g. LAT-5440"
                  />
                </FormField>
                <FormField label="Default Processor">
                  <Input
                    value={form.defaultProcessor}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        defaultProcessor: e.target.value,
                      }))
                    }
                    placeholder="Intel Core i7"
                  />
                </FormField>
                <FormField label="Default RAM">
                  <Input
                    value={form.defaultRamSpec}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, defaultRamSpec: e.target.value }))
                    }
                    placeholder="16GB DDR5"
                  />
                </FormField>
                <FormField label="Default Storage">
                  <Input
                    value={form.defaultStorageSpec}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        defaultStorageSpec: e.target.value,
                      }))
                    }
                    placeholder="512GB NVMe"
                  />
                </FormField>
                <FormField label="Default Warranty (Months)">
                  <Input
                    type="number"
                    min={0}
                    value={form.defaultWarrantyMonths}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        defaultWarrantyMonths: e.target.value,
                      }))
                    }
                    placeholder="36"
                  />
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Default OS">
                  <Input
                    value={form.defaultOperatingSystem}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        defaultOperatingSystem: e.target.value,
                      }))
                    }
                    placeholder="Windows 11 Pro"
                  />
                </FormField>
                <FormField label="Description">
                  <Textarea
                    rows={1}
                    value={form.description}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, description: e.target.value }))
                    }
                    placeholder="Standard specifications and notes"
                  />
                </FormField>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={submitting}>
                  <Plus className="mr-1.5 size-4" />
                  {submitting
                    ? "Saving..."
                    : editing
                      ? "Save Model Changes"
                      : "Create Hardware Model"}
                </Button>
                {editing ? (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel Edit
                  </Button>
                ) : null}
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">
              Hardware Models ({modelsQuery.data?.totalElements ?? 0})
            </CardTitle>
            <CardDescription>
              Reusable hardware templates associated with individual registered
              assets.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Select
              value={activeFilter}
              onValueChange={(v) => {
                setActiveFilter(
                  (v as "ALL" | "ACTIVE" | "INACTIVE") ?? "ALL",
                );
                setPage(0);
              }}
            >
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                <SelectItem value="INACTIVE">INACTIVE</SelectItem>
              </SelectContent>
            </Select>
            <SearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(0);
              }}
              placeholder="Search models..."
              className="w-full sm:w-56"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={modelsQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            loading={modelsQuery.isLoading}
            error={
              modelsQuery.isError ? resolveErrorMessage(modelsQuery.error) : null
            }
            onRetry={() => void modelsQuery.refetch()}
            emptyTitle="No hardware models found"
            emptyDescription="Create a reusable hardware model to standardize physical asset registrations."
          />

          <Pagination
            page={page}
            pageSize={pageSize}
            totalPages={modelsQuery.data?.totalPages ?? 0}
            totalElements={modelsQuery.data?.totalElements ?? 0}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="models"
            isLoading={modelsQuery.isFetching}
          />
        </CardContent>
      </Card>

      <ConfirmationDialog
        open={Boolean(confirmToggle)}
        onOpenChange={(open) => !open && setConfirmToggle(null)}
        title={
          confirmToggle?.active
            ? "Deactivate Hardware Model?"
            : "Activate Hardware Model?"
        }
        description={
          confirmToggle?.active
            ? "Inactive models cannot be picked for new registrations, while existing linked assets remain valid."
            : "Reactivating allows Asset Officers to register new hardware assets against this model."
        }
        confirmLabel={confirmToggle?.active ? "Deactivate" : "Activate"}
        onConfirm={() => void handleToggleActive()}
      />

      <ConfirmationDialog
        open={Boolean(confirmDelete)}
        onOpenChange={(open) => !open && setConfirmDelete(null)}
        title="Delete Unreferenced Hardware Model?"
        description={`Delete ${confirmDelete?.modelName ?? "this model"}? Models linked to existing assets cannot be deleted.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
