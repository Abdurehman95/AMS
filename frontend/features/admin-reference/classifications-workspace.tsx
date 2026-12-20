"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, Edit3, Plus, Tags } from "lucide-react";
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
  AssetCategory,
  CategoryType,
} from "@/entities/asset/model/asset.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { assetServiceClient } from "@/services/asset-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { FormField } from "@/shared/components/forms/form-field";
import { SearchInput } from "@/shared/components/forms/search-input";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import {
  Pagination,
  usePagination,
} from "@/shared/components/pagination";
import { useCategoriesQuery } from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

export function ClassificationsWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canManage = hasUserPermission(user, "DEPARTMENT_CATEGORY_MANAGE");
  const canDeactivate = hasUserPermission(user, "DEPARTMENT_CATEGORY_DEACTIVATE");

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [typeFilter, setTypeFilter] = useState<"ALL" | CategoryType>("ALL");
  const { page, size: pageSize, setPage, setSize: setPageSize } = usePagination(10);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [editingCat, setEditingCat] = useState<AssetCategory | null>(null);
  const [catCode, setCatCode] = useState("");
  const [catName, setCatName] = useState("");
  const [catDescription, setCatDescription] = useState("");
  const [catType, setCatType] = useState<CategoryType>("HARDWARE");
  const [saving, setSaving] = useState(false);

  const categoriesQuery = useCategoriesQuery({
    query: search.trim() || undefined,
    active: activeFilter === "ALL" ? undefined : activeFilter === "ACTIVE",
    categoryType: typeFilter === "ALL" ? undefined : typeFilter,
    page,
    size: pageSize,
  });

  const resetForm = () => {
    setEditingCat(null);
    setCatCode("");
    setCatName("");
    setCatDescription("");
    setCatType("HARDWARE");
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      if (editingCat) {
        await assetServiceClient.updateCategory(editingCat.id, {
          name: catName.trim(),
          description: catDescription.trim() || undefined,
          categoryType: catType,
        });
        notify({
          tone: "success",
          title: "Classification updated",
          description: `${editingCat.code} updated.`,
        });
      } else {
        await assetServiceClient.createCategory({
          code: catCode.trim().toUpperCase(),
          name: catName.trim(),
          description: catDescription.trim() || undefined,
          categoryType: catType,
        });
        notify({
          tone: "success",
          title: "Asset classification created",
          description: `${catCode.trim().toUpperCase()} added to asset classifications.`,
        });
      }
      resetForm();
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "categories"] });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Save failed", description: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (cat: AssetCategory) => {
    setErrorMsg(null);
    try {
      await assetServiceClient.deactivateCategory(cat.id);
      notify({
        tone: "success",
        title: "Classification deactivated",
        description: `${cat.code} — ${cat.name} deactivated.`,
      });
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "categories"] });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Deactivation failed", description: msg });
    }
  };

  const columns: readonly DataTableColumn<AssetCategory>[] = [
    {
      key: "code",
      header: "Code",
      cell: (row) => (
        <span className="font-mono text-xs font-semibold">{row.code}</span>
      ),
    },
    {
      key: "name",
      header: "Classification Name",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.name}</p>
          {row.description ? (
            <p className="text-xs text-muted-foreground">{row.description}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "categoryType",
      header: "Type",
      cell: (row) => (
        <StatusBadge
          label={row.categoryType ?? "HARDWARE"}
          tone={row.categoryType === "SOFTWARE" ? "info" : "neutral"}
        />
      ),
    },
    {
      key: "active",
      header: "Status",
      cell: (row) => (
        <StatusBadge
          label={row.active ? "ACTIVE" : "INACTIVE"}
          tone={row.active ? "success" : "neutral"}
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {canManage ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => {
                setEditingCat(row);
                setCatCode(row.code);
                setCatName(row.name);
                setCatDescription(row.description ?? "");
                setCatType(row.categoryType ?? "HARDWARE");
              }}
            >
              <Edit3 className="size-3" aria-hidden="true" />
              <span>Edit</span>
            </Button>
          ) : null}
          {canDeactivate && row.active ? (
            <ConfirmationDialog
              title={`Deactivate classification ${row.code}?`}
              description="Inactive classifications cannot be selected when registering new fixed assets. Backend does not expose reactivation."
              confirmLabel="Deactivate"
              destructive
              onConfirm={() => void handleDeactivate(row)}
              trigger={
                <Button type="button" size="xs" variant="destructive">
                  <Ban className="size-3" aria-hidden="true" />
                  <span>Deactivate</span>
                </Button>
              }
            />
          ) : null}
        </div>
      ),
    },
  ];

  const totalPages = categoriesQuery.data?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Asset classification error"
          description={errorMsg}
        />
      ) : null}

      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Tags className="size-4 text-primary" aria-hidden="true" />
              <span>
                {editingCat
                  ? `Edit Classification (${editingCat.code})`
                  : "Create Asset Classification"}
              </span>
            </CardTitle>
            <CardDescription>
              Persists `AssetCategory` records (`IT-EQUIP`, `FURNITURE`, `VEHICLES`, `MACHINERY`, etc.) in `asset-service`.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="grid gap-3 md:grid-cols-4">
              <FormField htmlFor="cls-code" label="Classification Code" required>
                <Input
                  id="cls-code"
                  value={catCode}
                  onChange={(e) => setCatCode(e.target.value)}
                  disabled={Boolean(editingCat)}
                  maxLength={30}
                  placeholder="IT-LAPTOP"
                  required
                />
              </FormField>
              <FormField htmlFor="cls-name" label="Classification Name" required>
                <Input
                  id="cls-name"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  maxLength={120}
                  placeholder="Enterprise Laptops"
                  required
                />
              </FormField>
              <FormField htmlFor="cls-type" label="Classification Type" required>
                <Select
                  value={catType}
                  onValueChange={(val) => val && setCatType(val as CategoryType)}
                >
                  <SelectTrigger id="cls-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="HARDWARE">HARDWARE</SelectItem>
                    <SelectItem value="SOFTWARE">SOFTWARE</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
              <FormField htmlFor="cls-desc" label="Description">
                <Textarea
                  id="cls-desc"
                  value={catDescription}
                  onChange={(e) => setCatDescription(e.target.value)}
                  rows={1}
                  placeholder="Laptops, servers, or software suites"
                />
              </FormField>
              <div className="flex flex-wrap gap-2 md:col-span-4">
                <Button type="submit" disabled={saving}>
                  <Plus className="size-4" aria-hidden="true" />
                  <span>
                    {saving
                      ? "Saving..."
                      : editingCat
                        ? "Update Classification"
                        : "Create Classification"}
                  </span>
                </Button>
                {editingCat ? (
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
              Asset Classifications ({categoriesQuery.data?.totalElements ?? 0})
            </CardTitle>
            <CardDescription>
              Used by Asset Officers during fixed asset registration (`POST /api/v1/assets`).
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Select
              value={typeFilter}
              onValueChange={(val) => {
                if (val) {
                  setTypeFilter(val as "ALL" | CategoryType);
                  setPage(0);
                }
              }}
            >
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Types</SelectItem>
                <SelectItem value="HARDWARE">HARDWARE</SelectItem>
                <SelectItem value="SOFTWARE">SOFTWARE</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={activeFilter}
              onValueChange={(val) => {
                if (val) {
                  setActiveFilter(val as "ALL" | "ACTIVE" | "INACTIVE");
                  setPage(0);
                }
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
              onChange={(val) => {
                setSearch(val);
                setPage(0);
              }}
              placeholder="Search classifications..."
              className="w-full sm:w-56"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={columns}
            data={categoriesQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            loading={categoriesQuery.isLoading}
            error={
              categoriesQuery.isError
                ? resolveErrorMessage(categoriesQuery.error)
                : null
            }
            onRetry={() => void categoriesQuery.refetch()}
            emptyTitle="No classifications configured"
            emptyDescription="Create an active asset classification above."
          />

          <Pagination
            page={page}
            pageSize={pageSize}
            totalPages={totalPages}
            totalElements={categoriesQuery.data?.totalElements ?? 0}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="classifications"
            isLoading={categoriesQuery.isFetching}
          />
        </CardContent>
      </Card>
    </div>
  );
}
