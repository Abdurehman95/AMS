"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, Building2, Edit3, FolderTree, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { AssetCategory } from "@/entities/asset/model/asset.types";
import type { Department } from "@/entities/department/model/department.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { resolveErrorMessage as formatQueryError } from "@/features/dashboards/shared/format-error";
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
import {
  dashboardQueryKeys,
  useCategoriesQuery,
  useDepartmentsQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

interface OrganizationManagerProps {
  readOnly?: boolean;
}

export function OrganizationManager({
  readOnly = false,
}: OrganizationManagerProps) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canManage = !readOnly && hasUserPermission(user, "DEPARTMENT_CATEGORY_MANAGE");
  const canDeactivate =
    !readOnly && hasUserPermission(user, "DEPARTMENT_CATEGORY_DEACTIVATE");

  const [deptSearch, setDeptSearch] = useState("");
  const [catSearch, setCatSearch] = useState("");
  const deptPagination = usePagination(10);
  const catPagination = usePagination(10);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const departmentsQuery = useDepartmentsQuery({
    query: deptSearch.trim() || undefined,
    page: deptPagination.page,
    size: deptPagination.size,
  });
  const categoriesQuery = useCategoriesQuery({
    query: catSearch.trim() || undefined,
    page: catPagination.page,
    size: catPagination.size,
  });

  // Department form state
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [deptCode, setDeptCode] = useState("");
  const [deptName, setDeptName] = useState("");
  const [deptDescription, setDeptDescription] = useState("");
  const [savingDept, setSavingDept] = useState(false);

  // Category form state
  const [editingCat, setEditingCat] = useState<AssetCategory | null>(null);
  const [catCode, setCatCode] = useState("");
  const [catName, setCatName] = useState("");
  const [catDescription, setCatDescription] = useState("");
  const [savingCat, setSavingCat] = useState(false);

  const resetDeptForm = () => {
    setEditingDept(null);
    setDeptCode("");
    setDeptName("");
    setDeptDescription("");
  };

  const resetCatForm = () => {
    setEditingCat(null);
    setCatCode("");
    setCatName("");
    setCatDescription("");
  };

  const handleSaveDepartment = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setSavingDept(true);
    try {
      if (editingDept) {
        await assetServiceClient.updateDepartment(editingDept.id, {
          name: deptName.trim(),
          description: deptDescription.trim() || undefined,
        });
        notify({
          tone: "success",
          title: "Department updated",
          description: `${editingDept.code} updated successfully.`,
        });
      } else {
        await assetServiceClient.createDepartment({
          code: deptCode.trim().toUpperCase(),
          name: deptName.trim(),
          description: deptDescription.trim() || undefined,
        });
        notify({
          tone: "success",
          title: "Department created",
          description: `${deptCode.trim().toUpperCase()} added to organization directory.`,
        });
      }
      resetDeptForm();
      await queryClient.invalidateQueries({
        queryKey: dashboardQueryKeys.departments(),
      });
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "departments"] });
    } catch (err) {
      const msg = formatQueryError(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Department save failed", description: msg });
    } finally {
      setSavingDept(false);
    }
  };

  const handleDeactivateDepartment = async (dept: Department) => {
    setErrorMsg(null);
    try {
      await assetServiceClient.deactivateDepartment(dept.id);
      notify({
        tone: "success",
        title: "Department deactivated",
        description: `${dept.code} — ${dept.name} marked inactive.`,
      });
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "departments"] });
    } catch (err) {
      const msg = formatQueryError(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Deactivation failed", description: msg });
    }
  };

  const handleSaveCategory = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setSavingCat(true);
    try {
      if (editingCat) {
        await assetServiceClient.updateCategory(editingCat.id, {
          name: catName.trim(),
          description: catDescription.trim() || undefined,
        });
        notify({
          tone: "success",
          title: "Category updated",
          description: `${editingCat.code} updated successfully.`,
        });
      } else {
        await assetServiceClient.createCategory({
          code: catCode.trim().toUpperCase(),
          name: catName.trim(),
          description: catDescription.trim() || undefined,
        });
        notify({
          tone: "success",
          title: "Category created",
          description: `${catCode.trim().toUpperCase()} added to asset classifications.`,
        });
      }
      resetCatForm();
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "categories"] });
    } catch (err) {
      const msg = formatQueryError(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Category save failed", description: msg });
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeactivateCategory = async (cat: AssetCategory) => {
    setErrorMsg(null);
    try {
      await assetServiceClient.deactivateCategory(cat.id);
      notify({
        tone: "success",
        title: "Category deactivated",
        description: `${cat.code} — ${cat.name} marked inactive.`,
      });
      await queryClient.invalidateQueries({ queryKey: ["dashboard", "categories"] });
    } catch (err) {
      const msg = formatQueryError(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Deactivation failed", description: msg });
    }
  };

  const showActions = canManage || canDeactivate;

  const departmentColumns: readonly DataTableColumn<Department>[] = [
    {
      key: "code",
      header: "Code",
      cell: (row) => <span className="font-mono text-xs font-semibold">{row.code}</span>,
    },
    {
      key: "name",
      header: "Department",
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
      key: "active",
      header: "Status",
      cell: (row) => (
        <StatusBadge
          label={row.active ? "ACTIVE" : "INACTIVE"}
          tone={row.active ? "success" : "neutral"}
        />
      ),
    },
    ...(showActions
      ? [
          {
            key: "actions",
            header: "Actions",
            cell: (row: Department) => (
              <div className="flex flex-wrap gap-1.5">
                {canManage ? (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      setEditingDept(row);
                      setDeptCode(row.code);
                      setDeptName(row.name);
                      setDeptDescription(row.description ?? "");
                    }}
                  >
                    <Edit3 className="size-3" aria-hidden="true" />
                    <span>Edit</span>
                  </Button>
                ) : null}
                {canDeactivate && row.active ? (
                  <ConfirmationDialog
                    title={`Deactivate department ${row.code}?`}
                    description="Inactive departments cannot receive new asset assignments or destination transfers."
                    confirmLabel="Deactivate"
                    destructive
                    onConfirm={() => void handleDeactivateDepartment(row)}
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
        ]
      : []),
  ];

  const categoryColumns: readonly DataTableColumn<AssetCategory>[] = [
    {
      key: "code",
      header: "Code",
      cell: (row) => <span className="font-mono text-xs font-semibold">{row.code}</span>,
    },
    {
      key: "name",
      header: "Category",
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
      key: "active",
      header: "Status",
      cell: (row) => (
        <StatusBadge
          label={row.active ? "ACTIVE" : "INACTIVE"}
          tone={row.active ? "success" : "neutral"}
        />
      ),
    },
    ...(showActions
      ? [
          {
            key: "actions",
            header: "Actions",
            cell: (row: AssetCategory) => (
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
                    }}
                  >
                    <Edit3 className="size-3" aria-hidden="true" />
                    <span>Edit</span>
                  </Button>
                ) : null}
                {canDeactivate && row.active ? (
                  <ConfirmationDialog
                    title={`Deactivate category ${row.code}?`}
                    description="Inactive categories cannot be selected when registering new fixed assets."
                    confirmLabel="Deactivate"
                    destructive
                    onConfirm={() => void handleDeactivateCategory(row)}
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
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      {!canManage && !canDeactivate ? (
        <FeedbackBanner
          tone="info"
          title="Read-Only Reference Directory"
          description="Departments and asset categories are managed exclusively by System Administration (SYSTEM_ADMIN). You can view and select active records during asset registration, assignments, and transfers."
        />
      ) : null}

      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Master data operation failed"
          description={errorMsg}
        />
      ) : null}

      <Tabs defaultValue="departments" className="space-y-4">
        <TabsList>
          <TabsTrigger value="departments" className="gap-1.5">
            <Building2 className="size-4" aria-hidden="true" />
            <span>Departments</span>
          </TabsTrigger>
          <TabsTrigger value="categories" className="gap-1.5">
            <FolderTree className="size-4" aria-hidden="true" />
            <span>Asset Categories</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="departments" className="space-y-4">
          {canManage ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {editingDept
                    ? `Edit Department (${editingDept.code})`
                    : "Create Department"}
                </CardTitle>
                <CardDescription>
                  Master department directory used for asset custody assignments and transfers.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleSaveDepartment}
                  className="grid gap-3 md:grid-cols-3"
                >
                  <FormField htmlFor="dept-code" label="Department Code" required>
                    <Input
                      id="dept-code"
                      value={deptCode}
                      onChange={(e) => setDeptCode(e.target.value)}
                      disabled={Boolean(editingDept)}
                      maxLength={30}
                      placeholder="IT-OPS"
                      required
                    />
                  </FormField>
                  <FormField htmlFor="dept-name" label="Department Name" required>
                    <Input
                      id="dept-name"
                      value={deptName}
                      onChange={(e) => setDeptName(e.target.value)}
                      maxLength={150}
                      placeholder="Information Technology Operations"
                      required
                    />
                  </FormField>
                  <FormField htmlFor="dept-desc" label="Description">
                    <Textarea
                      id="dept-desc"
                      value={deptDescription}
                      onChange={(e) => setDeptDescription(e.target.value)}
                      rows={1}
                      placeholder="Optional unit description"
                    />
                  </FormField>
                  <div className="flex flex-wrap gap-2 md:col-span-3">
                    <Button type="submit" disabled={savingDept}>
                      <Plus className="size-4" aria-hidden="true" />
                      <span>
                        {savingDept
                          ? "Saving..."
                          : editingDept
                            ? "Update Department"
                            : "Create Department"}
                      </span>
                    </Button>
                    {editingDept ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={resetDeptForm}
                      >
                        Cancel Edit
                      </Button>
                    ) : null}
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader className="gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">Department Directory</CardTitle>
                <CardDescription>
                  Total records: {departmentsQuery.data?.totalElements ?? 0}
                </CardDescription>
              </div>
              <SearchInput
                value={deptSearch}
                onChange={(value) => {
                  setDeptSearch(value);
                  deptPagination.resetPage();
                }}
                placeholder="Search code or name..."
                className="w-full sm:w-64"
              />
            </CardHeader>
            <CardContent className="space-y-4">
              <DataTable
                columns={departmentColumns}
                data={departmentsQuery.data?.content ?? []}
                rowKey={(row) => String(row.id)}
                loading={departmentsQuery.isLoading}
                error={
                  departmentsQuery.isError
                    ? formatQueryError(departmentsQuery.error)
                    : null
                }
                onRetry={() => void departmentsQuery.refetch()}
                emptyTitle="No departments found"
                emptyDescription={
                  canManage
                    ? "Create a department above to enable asset custody assignments."
                    : "Ask a System Administrator to register departments."
                }
              />
              <Pagination
                page={deptPagination.page}
                pageSize={deptPagination.size}
                totalPages={departmentsQuery.data?.totalPages ?? 0}
                totalElements={departmentsQuery.data?.totalElements ?? 0}
                onPageChange={deptPagination.setPage}
                onPageSizeChange={deptPagination.setSize}
                itemLabel="departments"
                isLoading={departmentsQuery.isFetching}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categories" className="space-y-4">
          {canManage ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {editingCat
                    ? `Edit Asset Category (${editingCat.code})`
                    : "Create Asset Category"}
                </CardTitle>
                <CardDescription>
                  Classifications assigned to fixed assets during qualification and registration.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleSaveCategory}
                  className="grid gap-3 md:grid-cols-3"
                >
                  <FormField htmlFor="cat-code" label="Category Code" required>
                    <Input
                      id="cat-code"
                      value={catCode}
                      onChange={(e) => setCatCode(e.target.value)}
                      disabled={Boolean(editingCat)}
                      maxLength={30}
                      placeholder="LAPTOP"
                      required
                    />
                  </FormField>
                  <FormField htmlFor="cat-name" label="Category Name" required>
                    <Input
                      id="cat-name"
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                      maxLength={120}
                      placeholder="Enterprise Laptops"
                      required
                    />
                  </FormField>
                  <FormField htmlFor="cat-desc" label="Description">
                    <Textarea
                      id="cat-desc"
                      value={catDescription}
                      onChange={(e) => setCatDescription(e.target.value)}
                      rows={1}
                      placeholder="Optional classification notes"
                    />
                  </FormField>
                  <div className="flex flex-wrap gap-2 md:col-span-3">
                    <Button type="submit" disabled={savingCat}>
                      <Plus className="size-4" aria-hidden="true" />
                      <span>
                        {savingCat
                          ? "Saving..."
                          : editingCat
                            ? "Update Category"
                            : "Create Category"}
                      </span>
                    </Button>
                    {editingCat ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={resetCatForm}
                      >
                        Cancel Edit
                      </Button>
                    ) : null}
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader className="gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">Asset Category Directory</CardTitle>
                <CardDescription>
                  Total categories: {categoriesQuery.data?.totalElements ?? 0}
                </CardDescription>
              </div>
              <SearchInput
                value={catSearch}
                onChange={(value) => {
                  setCatSearch(value);
                  catPagination.resetPage();
                }}
                placeholder="Search category..."
                className="w-full sm:w-64"
              />
            </CardHeader>
            <CardContent className="space-y-4">
              <DataTable
                columns={categoryColumns}
                data={categoriesQuery.data?.content ?? []}
                rowKey={(row) => String(row.id)}
                loading={categoriesQuery.isLoading}
                error={
                  categoriesQuery.isError
                    ? formatQueryError(categoriesQuery.error)
                    : null
                }
                onRetry={() => void categoriesQuery.refetch()}
                emptyTitle="No asset categories found"
                emptyDescription={
                  canManage
                    ? "Create an active category before registering fixed assets."
                    : "Ask a System Administrator to register asset categories."
                }
              />
              <Pagination
                page={catPagination.page}
                pageSize={catPagination.size}
                totalPages={categoriesQuery.data?.totalPages ?? 0}
                totalElements={categoriesQuery.data?.totalElements ?? 0}
                onPageChange={catPagination.setPage}
                onPageSizeChange={catPagination.setSize}
                itemLabel="categories"
                isLoading={categoriesQuery.isFetching}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}