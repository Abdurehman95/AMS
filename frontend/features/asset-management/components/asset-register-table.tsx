"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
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
import type {
  Asset,
  AssetCondition,
  AssetStatus,
} from "@/entities/asset/model/asset.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { formatQueryError } from "@/features/dashboards/shared/format-error";
import { itamOpsServiceClient } from "@/services/itam-ops-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { SearchInput } from "@/shared/components/forms/search-input";
import {
  Pagination,
  usePagination,
} from "@/shared/components/pagination";
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import {
  useAssetsQuery,
  useCategoriesQuery,
  useDepartmentsQuery,
} from "@/shared/hooks/use-dashboard-queries";

const STATUSES: readonly AssetStatus[] = [
  "REGISTERED",
  "AVAILABLE",
  "ASSIGNED",
  "UNDER_MAINTENANCE",
  "UNAVAILABLE",
  "PENDING_DISPOSAL",
  "DISPOSED",
];

const CONDITIONS: readonly AssetCondition[] = [
  "NEW",
  "GOOD",
  "FAIR",
  "POOR",
  "DAMAGED",
];

interface AssetRegisterTableProps {
  title: string;
  description: string;
  detailBaseHref: string;
  custodianScoped?: boolean;
}

export function AssetRegisterTable({
  title,
  description,
  detailBaseHref,
  custodianScoped = false,
}: AssetRegisterTableProps) {
  const { user } = useAuth();
  const [nameQuery, setNameQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | AssetStatus>("ALL");
  const [conditionFilter, setConditionFilter] = useState<
    "ALL" | AssetCondition
  >("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [modelFilter, setModelFilter] = useState<string>("ALL");
  const [departmentFilter, setDepartmentFilter] = useState<string>("ALL");
  const { page, size: pageSize, setPage, setSize: setPageSize } = usePagination(10);

  const assetsQuery = useAssetsQuery(
    {
      custodianSubjectId: custodianScoped ? user?.id : undefined,
      departmentId:
        !custodianScoped && departmentFilter !== "ALL"
          ? Number(departmentFilter)
          : undefined,
      name: nameQuery.trim() || undefined,
      status: statusFilter === "ALL" ? undefined : statusFilter,
      condition: conditionFilter === "ALL" ? undefined : conditionFilter,
      categoryId: categoryFilter === "ALL" ? undefined : Number(categoryFilter),
      hardwareModelId: modelFilter === "ALL" ? undefined : Number(modelFilter),
      page,
      size: pageSize,
    },
    !custodianScoped || Boolean(user?.id),
  );

  const categoriesQuery = useCategoriesQuery({ page: 0, size: 100 });
  const hardwareModelsQuery = useQuery({
    queryKey: ["itam-ops", "hardware-models", "register-filter"],
    enabled: !custodianScoped,
    queryFn: async () => {
      try {
        const res = await itamOpsServiceClient.listHardwareModels({
          page: 0,
          size: 100,
        });
        return res.data;
      } catch {
        return null;
      }
    },
  });
  const departmentsQuery = useDepartmentsQuery(
    { page: 0, size: 100 },
    !custodianScoped,
  );

  const columns: readonly DataTableColumn<Asset>[] = [
    {
      key: "tag",
      header: "Asset Tag",
      cell: (row) => (
        <div>
          <p className="text-xs font-medium tabular-nums">{row.assetTag}</p>
          <p className="text-[11px] text-muted-foreground">{row.categoryCode}</p>
        </div>
      ),
    },
    {
      key: "name",
      header: "Asset & Model",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.name}</p>
          <p className="text-xs text-muted-foreground">
            {row.hardwareModelName ? (
              <span className="font-medium text-[#04264A]">
                {row.manufacturer ? `${row.manufacturer} ` : ""}
                {row.hardwareModelName} ({row.hardwareModelCode})
              </span>
            ) : (
              <span className="text-[#9A4802]">Unlinked model</span>
            )}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {row.locationName ?? row.location ?? "No location"}
            {row.serialNumber ? ` · S/N ${row.serialNumber}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "custody",
      header: "Current Custody",
      cell: (row) => (
        <div className="text-xs">
          <p>{row.currentDepartmentCode ?? "Unassigned"}</p>
          {row.currentCustodianSubjectId ? (
            <p className="font-mono text-[11px] text-muted-foreground">
              {row.currentCustodianSubjectId}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status / Condition",
      cell: (row) => (
        <div className="flex flex-wrap gap-1">
          <WorkflowStatusBadge status={row.status} />
          <WorkflowStatusBadge status={row.currentCondition} />
        </div>
      ),
    },
    {
      key: "action",
      header: "Actions",
      cell: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Link
            href={`${detailBaseHref}/${row.id}`}
            className="inline-flex items-center gap-1 rounded-md border bg-background px-2.5 py-1 text-xs font-medium hover:bg-accent"
          >
            <span>Open</span>
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
          {custodianScoped &&
          ["REGISTERED", "AVAILABLE", "ASSIGNED"].includes(row.status) ? (
            <Link
              href={`/custodian/requests?assetId=${row.id}&tab=issue`}
              className="inline-flex items-center rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              Report Issue
            </Link>
          ) : null}
        </div>
      ),
    },
  ];

  const totalPages = assetsQuery.data?.totalPages ?? 1;

  return (
    <Card>
      <CardHeader className="gap-3">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <SearchInput
            value={nameQuery}
            onChange={(val) => {
              setNameQuery(val);
              setPage(0);
            }}
            placeholder="Filter by asset name..."
          />
          <Select
            value={statusFilter}
            onValueChange={(val) => {
              setStatusFilter(val as "ALL" | AssetStatus);
              setPage(0);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              {STATUSES.map((st) => (
                <SelectItem key={st} value={st}>
                  {st.replaceAll("_", " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={conditionFilter}
            onValueChange={(val) => {
              setConditionFilter(val as "ALL" | AssetCondition);
              setPage(0);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Condition" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Conditions</SelectItem>
              {CONDITIONS.map((cond) => (
                <SelectItem key={cond} value={cond}>
                  {cond}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={categoryFilter}
            onValueChange={(val) => {
              if (val) {
                setCategoryFilter(val);
                setPage(0);
              }
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Categories</SelectItem>
              {(categoriesQuery.data?.content ?? []).map((cat) => (
                <SelectItem key={cat.id} value={String(cat.id)}>
                  {cat.code} — {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {!custodianScoped ? (
            <Select
              value={modelFilter}
              onValueChange={(val) => {
                if (val) {
                  setModelFilter(val);
                  setPage(0);
                }
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Hardware Models">
                  {(val: string | null) => {
                    if (!val || val === "ALL") return "All Hardware Models";
                    const match = (
                      hardwareModelsQuery.data?.content ?? []
                    ).find((m) => String(m.id) === val);
                    return match
                      ? `${match.manufacturer} ${match.modelName} (${match.modelCode})`
                      : "All Hardware Models";
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Hardware Models</SelectItem>
                {(hardwareModelsQuery.data?.content ?? []).map((m) => (
                  <SelectItem key={m.id} value={String(m.id)}>
                    {m.manufacturer} {m.modelName} ({m.modelCode})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
          {!custodianScoped ? (
            <Select
              value={departmentFilter}
              onValueChange={(val) => {
                if (val) {
                  setDepartmentFilter(val);
                  setPage(0);
                }
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Departments">
                  {(val: string | null) => {
                    if (!val || val === "ALL") return "All Departments";
                    const match = (departmentsQuery.data?.content ?? []).find(
                      (d) => String(d.id) === val,
                    );
                    return match
                      ? `${match.code} — ${match.name}`
                      : "All Departments";
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Departments</SelectItem>
                {(departmentsQuery.data?.content ?? []).map((dept) => (
                  <SelectItem key={dept.id} value={String(dept.id)}>
                    {dept.code} — {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <DataTable
          columns={columns}
          data={assetsQuery.data?.content ?? []}
          rowKey={(row) => String(row.id)}
          isLoading={assetsQuery.isLoading}
          errorMessage={
            assetsQuery.isError ? formatQueryError(assetsQuery.error) : null
          }
          onRetry={() => void assetsQuery.refetch()}
          emptyTitle={
            custodianScoped
              ? "No assets currently assigned to you"
              : "No matching assets"
          }
          emptyDescription={
            custodianScoped
              ? "Pending or active assets assigned to your Keycloak subject will appear here."
              : "Adjust your search or status filter."
          }
        />

        <Pagination
          page={page}
          pageSize={pageSize}
          totalPages={totalPages}
          totalElements={assetsQuery.data?.totalElements ?? 0}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemLabel="assets"
          isLoading={assetsQuery.isFetching}
        />
      </CardContent>
    </Card>
  );
}