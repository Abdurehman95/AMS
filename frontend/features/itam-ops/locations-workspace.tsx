"use client";

import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRightLeft,
  Ban,
  CheckCircle2,
  Edit3,
  MapPin,
  Plus,
  Trash2,
} from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type {
  AssetLocationHistory,
  LocationRecord,
} from "@/entities/itam-ops/model/itam-ops.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { assetServiceClient } from "@/services/asset-service";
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
import { useToast } from "@/shared/providers/ToastProvider";

interface LocationsWorkspaceProps {
  readOnly?: boolean;
}

export function LocationsWorkspace({
  readOnly = false,
}: LocationsWorkspaceProps) {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const canManage = !readOnly && hasUserPermission(user, "LOCATION_MANAGE");
  const canMove = !readOnly && hasUserPermission(user, "LOCATION_MOVE");

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");
  const { page, size: pageSize, setPage, setSize: setPageSize } =
    usePagination(10);

  const [editing, setEditing] = useState<LocationRecord | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<LocationRecord | null>(
    null,
  );
  const [confirmDelete, setConfirmDelete] = useState<LocationRecord | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "destructive";
    title: string;
    message: string;
  } | null>(null);

  const [locForm, setLocForm] = useState({
    code: "",
    name: "",
    parentLocationId: "",
    address: "",
    description: "",
  });

  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [moveLocationId, setMoveLocationId] = useState("");
  const [moveReason, setMoveReason] = useState("");

  const locationsQuery = useQuery({
    queryKey: ["itam-ops", "locations", { page, pageSize, search, activeFilter }],
    queryFn: async () => {
      const res = await itamOpsServiceClient.listLocations({
        page,
        size: pageSize,
        query: search.trim() || undefined,
        active:
          activeFilter === "ALL" ? undefined : activeFilter === "ACTIVE",
      });
      return res.data;
    },
  });

  const activeLocationsQuery = useQuery({
    queryKey: ["itam-ops", "locations", "active-options"],
    queryFn: async () => {
      const res = await itamOpsServiceClient.listLocations({
        page: 0,
        size: 100,
        active: true,
      });
      return res.data;
    },
  });

  const assetsQuery = useQuery({
    queryKey: ["itam-ops", "assets-for-location"],
    queryFn: async () => {
      const res = await assetServiceClient.listAssets({ page: 0, size: 100 });
      return res.data;
    },
  });

  const historyQuery = useQuery({
    queryKey: ["itam-ops", "location-history", selectedAssetId],
    enabled: Boolean(selectedAssetId),
    queryFn: async () => {
      const res = await itamOpsServiceClient.listAssetLocationHistory(
        Number(selectedAssetId),
        { page: 0, size: 20 },
      );
      return res.data;
    },
  });

  const resetLocForm = () => {
    setEditing(null);
    setLocForm({
      code: "",
      name: "",
      parentLocationId: "",
      address: "",
      description: "",
    });
  };

  const handleSaveLocation = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    if ((!editing && !locForm.code.trim()) || !locForm.name.trim()) {
      setFeedback({
        tone: "destructive",
        title: "Missing location fields",
        message: "Location code and name are required.",
      });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      if (editing) {
        await itamOpsServiceClient.updateLocation(editing.id, {
          name: locForm.name.trim(),
          parentLocationId: locForm.parentLocationId
            ? Number(locForm.parentLocationId)
            : undefined,
          clearParentLocation: !locForm.parentLocationId,
          address: locForm.address.trim() || undefined,
          description: locForm.description.trim() || undefined,
        });
        notify({
          tone: "success",
          title: "Location updated",
          description: `${locForm.name} updated.`,
        });
      } else {
        await itamOpsServiceClient.createLocation({
          code: locForm.code.trim().toUpperCase(),
          name: locForm.name.trim(),
          parentLocationId: locForm.parentLocationId
            ? Number(locForm.parentLocationId)
            : undefined,
          address: locForm.address.trim() || undefined,
          description: locForm.description.trim() || undefined,
        });
        notify({
          tone: "success",
          title: "Location registered",
          description: `${locForm.name} is active for asset tracking.`,
        });
      }
      resetLocForm();
      await queryClient.invalidateQueries({ queryKey: ["itam-ops", "locations"] });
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

  const handleMoveAsset = async (e: FormEvent) => {
    e.preventDefault();
    if (!canMove || !selectedAssetId || !moveLocationId || !moveReason.trim()) {
      setFeedback({
        tone: "destructive",
        title: "Incomplete movement request",
        message:
          "Select an asset, active destination location, and movement reason.",
      });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await itamOpsServiceClient.moveAssetLocation(Number(selectedAssetId), {
        locationId: Number(moveLocationId),
        reason: moveReason.trim(),
      });
      notify({
        tone: "success",
        title: "Physical location updated",
        description: "Location movement and immutable history recorded.",
      });
      setMoveReason("");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["itam-ops", "location-history", selectedAssetId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["itam-ops", "assets-for-location"],
        }),
        queryClient.invalidateQueries({ queryKey: ["itam-ops", "locations"] }),
      ]);
    } catch (err) {
      setFeedback({
        tone: "destructive",
        title: "Location move failed",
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
        await itamOpsServiceClient.deactivateLocation(confirmToggle.id);
      } else {
        await itamOpsServiceClient.activateLocation(confirmToggle.id);
      }
      notify({
        tone: "success",
        title: confirmToggle.active
          ? "Location deactivated"
          : "Location activated",
        description: `${confirmToggle.name} updated without altering asset history.`,
      });
      setConfirmToggle(null);
      await queryClient.invalidateQueries({ queryKey: ["itam-ops", "locations"] });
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
      await itamOpsServiceClient.deleteLocation(confirmDelete.id);
      notify({
        tone: "success",
        title: "Location deleted",
        description: `${confirmDelete.name} removed.`,
      });
      setConfirmDelete(null);
      await queryClient.invalidateQueries({ queryKey: ["itam-ops", "locations"] });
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

  const locColumns: DataTableColumn<LocationRecord>[] = [
    {
      key: "name",
      header: "Location",
      cell: (row) => (
        <div>
          <p className="font-semibold text-[#252B35]">{row.name}</p>
          <p className="font-mono text-xs text-[#0756A5]">{row.code}</p>
        </div>
      ),
    },
    {
      key: "parent",
      header: "Parent Location",
      cell: (row) => (
        <span className="text-xs text-muted-foreground">
          {row.parentLocationName ?? "Top Level"}
        </span>
      ),
    },
    {
      key: "address",
      header: "Address / Room",
      cell: (row) => (
        <span className="text-xs text-muted-foreground">
          {row.address ?? "—"}
        </span>
      ),
    },
    {
      key: "assets",
      header: "Assets Here",
      cell: (row) => (
        <span className="font-semibold text-[#0756A5]">{row.assetCount}</span>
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
            cell: (row: LocationRecord) => (
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditing(row);
                    setLocForm({
                      code: row.code,
                      name: row.name,
                      parentLocationId: row.parentLocationId
                        ? String(row.parentLocationId)
                        : "",
                      address: row.address ?? "",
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
                {row.assetCount === 0 ? (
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

  const historyColumns: DataTableColumn<AssetLocationHistory>[] = [
    {
      key: "effective",
      header: "Effective Date",
      cell: (row) => (
        <span className="text-xs text-muted-foreground">
          {new Date(row.effectiveDate).toLocaleString()}
        </span>
      ),
    },
    {
      key: "route",
      header: "Movement",
      cell: (row) => (
        <span className="text-xs font-medium text-[#252B35]">
          {row.previousLocationName ?? "Initial"} →{" "}
          <span className="text-[#0756A5]">{row.newLocationName}</span>
        </span>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      cell: (row) => <span className="text-xs">{row.reason}</span>,
    },
    {
      key: "actor",
      header: "Recorded By",
      cell: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.movedBySubjectId}
        </span>
      ),
    },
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

      <Tabs defaultValue="catalog" className="space-y-4">
        <TabsList>
          <TabsTrigger value="catalog">Locations Catalog</TabsTrigger>
          <TabsTrigger value="movements">
            Asset Location Movements & History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="catalog" className="space-y-6">
          {canManage ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MapPin className="size-4 text-[#0756A5]" />
                  <span>
                    {editing
                      ? `Edit Location — ${editing.code}`
                      : "Register Physical Location"}
                  </span>
                </CardTitle>
                <CardDescription>
                  Locations track physical placement separately from
                  organizational department membership.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveLocation} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <FormField label="Location Code" required>
                      <Input
                        value={locForm.code}
                        disabled={Boolean(editing)}
                        onChange={(e) =>
                          setLocForm((p) => ({ ...p, code: e.target.value }))
                        }
                        placeholder="e.g. LOC-BLDG-A"
                      />
                    </FormField>
                    <FormField label="Location Name" required>
                      <Input
                        value={locForm.name}
                        onChange={(e) =>
                          setLocForm((p) => ({ ...p, name: e.target.value }))
                        }
                        placeholder="e.g. Engineering Lab 1"
                      />
                    </FormField>
                    <FormField label="Parent Location">
                      <Select
                        value={locForm.parentLocationId || "__NONE__"}
                        onValueChange={(val) =>
                          setLocForm((p) => ({
                            ...p,
                            parentLocationId:
                              !val || val === "__NONE__" ? "" : val,
                          }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="None (Top Level)" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__NONE__">
                            None (Top Level)
                          </SelectItem>
                          {(activeLocationsQuery.data?.content ?? [])
                            .filter((l) => l.id !== editing?.id)
                            .map((l) => (
                              <SelectItem key={l.id} value={String(l.id)}>
                                {l.name} ({l.code})
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </FormField>
                    <FormField label="Address / Floor">
                      <Input
                        value={locForm.address}
                        onChange={(e) =>
                          setLocForm((p) => ({ ...p, address: e.target.value }))
                        }
                        placeholder="Main Campus, Floor 2"
                      />
                    </FormField>
                  </div>
                  <FormField label="Description">
                    <Textarea
                      rows={1}
                      value={locForm.description}
                      onChange={(e) =>
                        setLocForm((p) => ({
                          ...p,
                          description: e.target.value,
                        }))
                      }
                      placeholder="Optional storage room or lab details"
                    />
                  </FormField>
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" disabled={submitting}>
                      <Plus className="mr-1.5 size-4" />
                      {submitting
                        ? "Saving..."
                        : editing
                          ? "Save Location"
                          : "Create Location"}
                    </Button>
                    {editing ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={resetLocForm}
                      >
                        Cancel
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
                  Locations ({locationsQuery.data?.totalElements ?? 0})
                </CardTitle>
                <CardDescription>
                  Inactivating a location preserves associated assets and
                  historical movements.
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
                  placeholder="Search locations..."
                  className="w-full sm:w-56"
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <DataTable
                columns={locColumns}
                data={locationsQuery.data?.content ?? []}
                rowKey={(row) => String(row.id)}
                loading={locationsQuery.isLoading}
                error={
                  locationsQuery.isError
                    ? resolveErrorMessage(locationsQuery.error)
                    : null
                }
                onRetry={() => void locationsQuery.refetch()}
                emptyTitle="No locations configured"
                emptyDescription="Register buildings, floors, stores, or labs above."
              />
              <Pagination
                page={page}
                pageSize={pageSize}
                totalPages={locationsQuery.data?.totalPages ?? 0}
                totalElements={locationsQuery.data?.totalElements ?? 0}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
                itemLabel="locations"
                isLoading={locationsQuery.isFetching}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="movements" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ArrowRightLeft className="size-4 text-[#0756A5]" />
                <span>Physical Location Movement & History</span>
              </CardTitle>
              <CardDescription>
                Select an asset to inspect its location history or record a
                completed physical movement.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <form onSubmit={handleMoveAsset} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <FormField label="Hardware Asset" required>
                    <Select
                      value={selectedAssetId}
                      onValueChange={(v) => setSelectedAssetId(v ?? "")}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select asset to inspect or move" />
                      </SelectTrigger>
                      <SelectContent>
                        {(assetsQuery.data?.content ?? []).map((a) => (
                          <SelectItem key={a.id} value={String(a.id)}>
                            {a.assetTag} — {a.name} (
                            {a.locationName ?? a.location ?? "No location"})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>

                  {canMove ? (
                    <>
                      <FormField label="Destination Active Location" required>
                        <Select
                          value={moveLocationId}
                          onValueChange={(v) => setMoveLocationId(v ?? "")}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select destination location" />
                          </SelectTrigger>
                          <SelectContent>
                            {(activeLocationsQuery.data?.content ?? []).map(
                              (l) => (
                                <SelectItem key={l.id} value={String(l.id)}>
                                  {l.name} ({l.code})
                                </SelectItem>
                              ),
                            )}
                          </SelectContent>
                        </Select>
                      </FormField>
                      <FormField label="Movement Reason" required>
                        <Input
                          value={moveReason}
                          onChange={(e) => setMoveReason(e.target.value)}
                          placeholder="e.g. Relocated to Computer Lab 1"
                        />
                      </FormField>
                    </>
                  ) : null}
                </div>
                {canMove ? (
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Recording..." : "Record Physical Movement"}
                  </Button>
                ) : null}
              </form>

              <DataTable
                columns={historyColumns}
                data={historyQuery.data?.content ?? []}
                rowKey={(row) => String(row.id)}
                loading={historyQuery.isLoading}
                error={
                  historyQuery.isError
                    ? resolveErrorMessage(historyQuery.error)
                    : null
                }
                emptyTitle={
                  selectedAssetId
                    ? "No recorded location movements yet"
                    : "Select an asset above"
                }
                emptyDescription={
                  selectedAssetId
                    ? "Moves recorded via registration or physical relocation appear here."
                    : "Choose any asset to view its immutable location trail."
                }
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <ConfirmationDialog
        open={Boolean(confirmToggle)}
        onOpenChange={(open) => !open && setConfirmToggle(null)}
        title={
          confirmToggle?.active ? "Deactivate Location?" : "Activate Location?"
        }
        description="Existing asset assignments and historical location movements remain preserved."
        confirmLabel={confirmToggle?.active ? "Deactivate" : "Activate"}
        onConfirm={() => void handleToggleActive()}
      />

      <ConfirmationDialog
        open={Boolean(confirmDelete)}
        onOpenChange={(open) => !open && setConfirmDelete(null)}
        title="Delete Unreferenced Location?"
        description={`Delete ${confirmDelete?.name ?? "this location"}?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
