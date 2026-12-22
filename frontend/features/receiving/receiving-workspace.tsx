"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { PackageCheck, Plus, Trash2 } from "lucide-react";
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
import type { AssetCondition } from "@/entities/asset/model/asset.types";
import type {
  ReceivedItem,
  ReceivedItemType,
  ReceivingRecord,
  ReceivingType,
} from "@/entities/receiving/model/receiving.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { hasUserPermission } from "@/features/authentication/utils/roles";
import { formatQueryError, resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { assetServiceClient } from "@/services/asset-service";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { EmptyState } from "@/shared/components/feedback/empty-state";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { LoadingState } from "@/shared/components/feedback/loading-state";
import { FormField } from "@/shared/components/forms/form-field";
import { SearchInput } from "@/shared/components/forms/search-input";
import {
  Pagination,
  paginateClientItems,
  usePagination,
} from "@/shared/components/pagination";
import { WorkflowStatusBadge } from "@/shared/components/workflow/status-helpers";
import { WorkflowStepper } from "@/shared/components/workflow/workflow-stepper";
import {
  useReceivingRecordQuery,
  useReceivingRecordsQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { useToast } from "@/shared/providers/ToastProvider";

interface ItemDraft {
  itemType: ReceivedItemType;
  itemName: string;
  description: string;
  quantity: string;
  unitCost: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  itemCondition: "" | AssetCondition;
  softwarePublisher: string;
  licenseType: string;
  licensingModel: string;
  licenseAgreementRef: string;
}

const INITIAL_ITEM_DRAFT: ItemDraft = {
  itemType: "HARDWARE",
  itemName: "",
  description: "",
  quantity: "1",
  unitCost: "",
  manufacturer: "",
  model: "",
  serialNumber: "",
  itemCondition: "NEW",
  softwarePublisher: "",
  licenseType: "SUBSCRIPTION",
  licensingModel: "NAMED_USER",
  licenseAgreementRef: "",
};

export function ReceivingWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();
  const canCreate = hasUserPermission(user, "RECEIVING_CREATE");

  const [typeFilter, setTypeFilter] = useState<"ALL" | ReceivingType>("ALL");
  const [search, setSearch] = useState("");
  const { page, size: pageSize, setPage, setSize: setPageSize } = usePagination(10);
  const itemsPagination = usePagination(10);
  const [selectedRecordId, setSelectedRecordId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create receiving record form
  const [receivingReference, setReceivingReference] = useState("");
  const [receivingType, setReceivingType] = useState<ReceivingType>("PURCHASE");
  const [sourceReference, setSourceReference] = useState("");
  const [receivedDate, setReceivedDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [sourceName, setSourceName] = useState("");
  const [description, setDescription] = useState("");
  const [draftItems, setDraftItems] = useState<ItemDraft[]>([
    { ...INITIAL_ITEM_DRAFT },
  ]);
  const [creatingRecord, setCreatingRecord] = useState(false);

  // Add item to existing record form
  const [extraItem, setExtraItem] = useState<ItemDraft>({
    ...INITIAL_ITEM_DRAFT,
  });
  const [addingItem, setAddingItem] = useState(false);

  const recordsQuery = useReceivingRecordsQuery({
    receivingType: typeFilter === "ALL" ? undefined : typeFilter,
    query: search.trim() || undefined,
    page,
    size: pageSize,
  });

  const detailQuery = useReceivingRecordQuery(selectedRecordId ?? 0, Boolean(selectedRecordId));
  const paginatedLineItems = paginateClientItems(
    detailQuery.data?.items ?? [],
    itemsPagination.page,
    itemsPagination.size,
  );

  const handleDraftItemChange = (
    index: number,
    field: keyof ItemDraft,
    val: string,
  ) => {
    setDraftItems((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: val } : row)),
    );
  };

  const handleCreateRecord = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    const validItems = draftItems
      .filter((row) => row.itemName.trim().length > 0)
      .map((row) => ({
        itemType: row.itemType,
        itemName: row.itemName.trim(),
        description: row.description.trim() || undefined,
        quantity: Math.max(1, Number.parseInt(row.quantity || "1", 10) || 1),
        unitCost:
          row.unitCost.trim() !== ""
            ? Number.parseFloat(row.unitCost)
            : undefined,
        manufacturer:
          row.itemType === "HARDWARE" ? row.manufacturer.trim() || undefined : undefined,
        model: row.itemType === "HARDWARE" ? row.model.trim() || undefined : undefined,
        serialNumber:
          row.itemType === "HARDWARE" ? row.serialNumber.trim() || undefined : undefined,
        itemCondition:
          row.itemType === "HARDWARE" && row.itemCondition
            ? row.itemCondition
            : undefined,
        softwarePublisher:
          row.itemType === "SOFTWARE"
            ? row.softwarePublisher.trim() || undefined
            : undefined,
        licenseType:
          row.itemType === "SOFTWARE" ? row.licenseType || undefined : undefined,
        licensingModel:
          row.itemType === "SOFTWARE" ? row.licensingModel || undefined : undefined,
        licenseAgreementRef:
          row.itemType === "SOFTWARE"
            ? row.licenseAgreementRef.trim() || undefined
            : undefined,
      }));

    setCreatingRecord(true);
    try {
      const res = await assetServiceClient.createReceivingRecord({
        receivingReference: receivingReference.trim(),
        receivingType,
        sourceReference: sourceReference.trim() || undefined,
        receivedDate,
        sourceName: sourceName.trim() || undefined,
        description: description.trim() || undefined,
        items: validItems,
      });
      setReceivingReference("");
      setSourceReference("");
      setSourceName("");
      setDescription("");
      setDraftItems([{ ...INITIAL_ITEM_DRAFT }]);
      setSelectedRecordId(res.data.id);
      notify({
        tone: "success",
        title: "Receiving record persisted",
        description: `${res.data.receivingReference} created (${res.data.items.length} item line(s)). Next step: verify items.`,
      });
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "receiving-records"],
      });
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "received-items"],
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Failed to create receiving record",
        description: msg,
      });
    } finally {
      setCreatingRecord(false);
    }
  };

  const handleAddItem = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedRecordId || !extraItem.itemName.trim()) {
      return;
    }
    setErrorMsg(null);
    setAddingItem(true);
    try {
      await assetServiceClient.addReceivedItem({
        receivingRecordId: selectedRecordId,
        itemType: extraItem.itemType,
        itemName: extraItem.itemName.trim(),
        description: extraItem.description.trim() || undefined,
        quantity: Math.max(1, Number.parseInt(extraItem.quantity || "1", 10) || 1),
        unitCost:
          extraItem.unitCost.trim() !== ""
            ? Number.parseFloat(extraItem.unitCost)
            : undefined,
        manufacturer:
          extraItem.itemType === "HARDWARE"
            ? extraItem.manufacturer.trim() || undefined
            : undefined,
        model:
          extraItem.itemType === "HARDWARE"
            ? extraItem.model.trim() || undefined
            : undefined,
        serialNumber:
          extraItem.itemType === "HARDWARE"
            ? extraItem.serialNumber.trim() || undefined
            : undefined,
        itemCondition:
          extraItem.itemType === "HARDWARE" && extraItem.itemCondition
            ? extraItem.itemCondition
            : undefined,
        softwarePublisher:
          extraItem.itemType === "SOFTWARE"
            ? extraItem.softwarePublisher.trim() || undefined
            : undefined,
        licenseType:
          extraItem.itemType === "SOFTWARE"
            ? extraItem.licenseType || undefined
            : undefined,
        licensingModel:
          extraItem.itemType === "SOFTWARE"
            ? extraItem.licensingModel || undefined
            : undefined,
        licenseAgreementRef:
          extraItem.itemType === "SOFTWARE"
            ? extraItem.licenseAgreementRef.trim() || undefined
            : undefined,
      });
      setExtraItem({ ...INITIAL_ITEM_DRAFT });
      notify({
        tone: "success",
        title: "Item added to receipt",
        description: "Item entered verification queue as PENDING.",
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "receiving-record", selectedRecordId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "receiving-records"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "received-items"],
        }),
      ]);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({ tone: "destructive", title: "Unable to add item", description: msg });
    } finally {
      setAddingItem(false);
    }
  };

  const recordColumns: readonly DataTableColumn<ReceivingRecord>[] = [
    {
      key: "ref",
      header: "Reference",
      cell: (row) => (
        <span className="font-mono text-xs font-semibold">
          {row.receivingReference}
        </span>
      ),
    },
    {
      key: "type",
      header: "Type",
      cell: (row) => <WorkflowStatusBadge status={row.receivingType} />,
    },
    {
      key: "source",
      header: "Source / Vendor / Donor",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.sourceName}</p>
          {row.sourceReference ? (
            <p className="font-mono text-[11px] text-muted-foreground">
              PO/Doc: {row.sourceReference}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "date",
      header: "Received Date",
      cell: (row) => <span className="text-xs">{row.receivedDate}</span>,
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => <WorkflowStatusBadge status={row.status} />,
    },
    {
      key: "action",
      header: "Inspect",
      cell: (row) => (
        <Button
          type="button"
          size="xs"
          variant={selectedRecordId === row.id ? "default" : "outline"}
          onClick={() => setSelectedRecordId(row.id)}
        >
          View Items
        </Button>
      ),
    },
  ];

  const itemColumns: readonly DataTableColumn<ReceivedItem>[] = [
    {
      key: "name",
      header: "Item Name",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.itemName}</p>
          {row.description ? (
            <p className="text-xs text-muted-foreground">{row.description}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "qty",
      header: "Qty / Cost",
      cell: (row) => (
        <span className="font-mono text-xs">
          {row.quantity}
          {row.unitCost !== null ? ` @ ${row.unitCost.toLocaleString()}` : ""}
        </span>
      ),
    },
    {
      key: "verify",
      header: "Verification",
      cell: (row) => <WorkflowStatusBadge status={row.verificationStatus} />,
    },
    {
      key: "qualify",
      header: "Qualification",
      cell: (row) => <WorkflowStatusBadge status={row.qualificationStatus} />,
    },
  ];

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <FeedbackBanner
          tone="destructive"
          title="Receiving action failed"
          description={errorMsg}
        />
      ) : null}

      {!canCreate ? (
        <FeedbackBanner
          tone="info"
          title="Read-Only Oversight View"
          description="Your account can view store intake records, while recording new receipts and items requires the STORE_OFFICER role."
        />
      ) : null}

      {canCreate ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <PackageCheck className="size-4 text-primary" aria-hidden="true" />
              <span>Record Purchase or Donation Intake</span>
            </CardTitle>
            <CardDescription>
              Persists a receiving header (`POST /api/v1/receiving-records`) and initial items into the Store verification queue.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateRecord} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <FormField htmlFor="rec-ref" label="Receiving Reference" required>
                  <Input
                    id="rec-ref"
                    value={receivingReference}
                    onChange={(e) => setReceivingReference(e.target.value)}
                    placeholder="GRN-2026-001"
                    maxLength={50}
                    required
                  />
                </FormField>
                <FormField htmlFor="rec-type" label="Intake Type" required>
                  <Select
                    value={receivingType}
                    onValueChange={(v) => {
                      const next = v as ReceivingType;
                      if (next !== receivingType) {
                        setReceivingType(next);
                        setSourceName("");
                        setSourceReference("");
                      }
                    }}
                  >
                    <SelectTrigger id="rec-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PURCHASE">PURCHASE</SelectItem>
                      <SelectItem value="DONATION">DONATION</SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField htmlFor="rec-date" label="Received Date" required>
                  <Input
                    id="rec-date"
                    type="date"
                    value={receivedDate}
                    onChange={(e) => setReceivedDate(e.target.value)}
                    required
                  />
                </FormField>
                <FormField
                  htmlFor="rec-source-name"
                  label={receivingType === "PURCHASE" ? "Vendor Name" : "Donor Name"}
                >
                  <Input
                    id="rec-source-name"
                    value={sourceName}
                    onChange={(e) => setSourceName(e.target.value)}
                    placeholder={
                      receivingType === "PURCHASE"
                        ? "Supplier or vendor organization"
                        : "Donor organization or individual"
                    }
                    maxLength={180}
                  />
                </FormField>
                <FormField
                  htmlFor="rec-source-ref"
                  label={
                    receivingType === "PURCHASE"
                      ? "PO Reference"
                      : "Donation Reference"
                  }
                >
                  <Input
                    id="rec-source-ref"
                    value={sourceReference}
                    onChange={(e) => setSourceReference(e.target.value)}
                    placeholder={
                      receivingType === "PURCHASE" ? "PO-8841" : "DON-2026-001"
                    }
                    maxLength={100}
                  />
                </FormField>
                <FormField htmlFor="rec-desc" label="Receiving Notes">
                  <Textarea
                    id="rec-desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={1}
                    placeholder="Delivery condition or batch notes"
                  />
                </FormField>
              </div>

              <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Received Line Items
                  </p>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      setDraftItems((prev) => [...prev, { ...INITIAL_ITEM_DRAFT }])
                    }
                  >
                    <Plus className="size-3" aria-hidden="true" />
                    <span>Add Line</span>
                  </Button>
                </div>

                {draftItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="space-y-2 rounded-md border bg-muted/20 p-2.5"
                  >
                    <div className="grid gap-2 md:grid-cols-12 md:items-end">
                      <div className="md:col-span-2">
                        <FormField
                          htmlFor={`item-type-${idx}`}
                          label="Intake Type"
                        >
                          <Select
                            value={item.itemType}
                            onValueChange={(v) =>
                              v && handleDraftItemChange(idx, "itemType", v)
                            }
                          >
                            <SelectTrigger id={`item-type-${idx}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="HARDWARE">IT Hardware</SelectItem>
                              <SelectItem value="SOFTWARE">Software License</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormField>
                      </div>
                      <div className="md:col-span-4">
                        <FormField
                          htmlFor={`item-name-${idx}`}
                          label={item.itemType === "SOFTWARE" ? "License / Suite Name" : "Item Name"}
                        >
                          <Input
                            id={`item-name-${idx}`}
                            value={item.itemName}
                            onChange={(e) =>
                              handleDraftItemChange(idx, "itemName", e.target.value)
                            }
                            placeholder={
                              item.itemType === "SOFTWARE"
                                ? "Microsoft 365 E3 Pack"
                                : "ThinkPad T14 Gen 5"
                            }
                            required={idx === 0}
                          />
                        </FormField>
                      </div>
                      <div className="md:col-span-3">
                        <FormField
                          htmlFor={`item-desc-${idx}`}
                          label="Description"
                        >
                          <Input
                            id={`item-desc-${idx}`}
                            value={item.description}
                            onChange={(e) =>
                              handleDraftItemChange(idx, "description", e.target.value)
                            }
                            placeholder="Spec or license note"
                          />
                        </FormField>
                      </div>
                      <div className="md:col-span-1">
                        <FormField
                          htmlFor={`item-qty-${idx}`}
                          label="Qty"
                        >
                          <Input
                            id={`item-qty-${idx}`}
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) =>
                              handleDraftItemChange(idx, "quantity", e.target.value)
                            }
                            required
                          />
                        </FormField>
                      </div>
                      <div className="flex gap-1.5 md:col-span-2">
                        <FormField
                          htmlFor={`item-cost-${idx}`}
                          label="Unit Cost"
                          className="flex-1"
                        >
                          <Input
                            id={`item-cost-${idx}`}
                            type="number"
                            min={0}
                            step="0.01"
                            value={item.unitCost}
                            onChange={(e) =>
                              handleDraftItemChange(idx, "unitCost", e.target.value)
                            }
                            placeholder="0.00"
                          />
                        </FormField>
                        {draftItems.length > 1 ? (
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            className="self-end text-destructive"
                            aria-label="Remove item row"
                            onClick={() =>
                              setDraftItems((prev) =>
                                prev.filter((_, i) => i !== idx),
                              )
                            }
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    {item.itemType === "HARDWARE" ? (
                      <div className="grid gap-2 md:grid-cols-4">
                        <FormField htmlFor={`item-mfg-${idx}`} label="Manufacturer">
                          <Input
                            id={`item-mfg-${idx}`}
                            value={item.manufacturer}
                            onChange={(e) =>
                              handleDraftItemChange(idx, "manufacturer", e.target.value)
                            }
                            placeholder="Dell / Lenovo / Cisco"
                          />
                        </FormField>
                        <FormField htmlFor={`item-model-${idx}`} label="Model">
                          <Input
                            id={`item-model-${idx}`}
                            value={item.model}
                            onChange={(e) =>
                              handleDraftItemChange(idx, "model", e.target.value)
                            }
                            placeholder="Latitude 7450"
                          />
                        </FormField>
                        <FormField htmlFor={`item-sn-${idx}`} label="Serial Number">
                          <Input
                            id={`item-sn-${idx}`}
                            value={item.serialNumber}
                            onChange={(e) =>
                              handleDraftItemChange(idx, "serialNumber", e.target.value)
                            }
                            placeholder="SN-001"
                          />
                        </FormField>
                        <FormField htmlFor={`item-cond-${idx}`} label="Intake Condition">
                          <Select
                            value={item.itemCondition || "NEW"}
                            onValueChange={(v) =>
                              v && handleDraftItemChange(idx, "itemCondition", v)
                            }
                          >
                            <SelectTrigger id={`item-cond-${idx}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="NEW">NEW</SelectItem>
                              <SelectItem value="GOOD">GOOD</SelectItem>
                              <SelectItem value="FAIR">FAIR</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormField>
                      </div>
                    ) : (
                      <div className="grid gap-2 md:grid-cols-4">
                        <FormField htmlFor={`item-pub-${idx}`} label="Software Publisher">
                          <Input
                            id={`item-pub-${idx}`}
                            value={item.softwarePublisher}
                            onChange={(e) =>
                              handleDraftItemChange(idx, "softwarePublisher", e.target.value)
                            }
                            placeholder="Microsoft / JetBrains / Adobe"
                          />
                        </FormField>
                        <FormField htmlFor={`item-ltype-${idx}`} label="License Type">
                          <Select
                            value={item.licenseType || "SUBSCRIPTION"}
                            onValueChange={(v) =>
                              v && handleDraftItemChange(idx, "licenseType", v)
                            }
                          >
                            <SelectTrigger id={`item-ltype-${idx}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="PER_USER">PER_USER</SelectItem>
                              <SelectItem value="PER_DEVICE">PER_DEVICE</SelectItem>
                              <SelectItem value="SUBSCRIPTION">SUBSCRIPTION</SelectItem>
                              <SelectItem value="PERPETUAL">PERPETUAL</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormField>
                        <FormField htmlFor={`item-lmod-${idx}`} label="Licensing Model">
                          <Select
                            value={item.licensingModel || "NAMED_USER"}
                            onValueChange={(v) =>
                              v && handleDraftItemChange(idx, "licensingModel", v)
                            }
                          >
                            <SelectTrigger id={`item-lmod-${idx}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="NAMED_USER">NAMED_USER</SelectItem>
                              <SelectItem value="CONCURRENT">CONCURRENT</SelectItem>
                              <SelectItem value="DEVICE">DEVICE</SelectItem>
                              <SelectItem value="ENTERPRISE">ENTERPRISE</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormField>
                        <FormField htmlFor={`item-lagree-${idx}`} label="Agreement / Contract Ref">
                          <Input
                            id={`item-lagree-${idx}`}
                            value={item.licenseAgreementRef}
                            onChange={(e) =>
                              handleDraftItemChange(idx, "licenseAgreementRef", e.target.value)
                            }
                            placeholder="EA-MS-2026"
                          />
                        </FormField>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <Button type="submit" disabled={creatingRecord}>
                {creatingRecord ? "Submitting..." : "Create Receiving Record"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Receiving Records Directory</CardTitle>
            <CardDescription>
              Select any record to inspect its received items or append new lines.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Select
              value={typeFilter}
              onValueChange={(v) => {
                setTypeFilter(v as "ALL" | ReceivingType);
                setPage(0);
              }}
            >
              <SelectTrigger className="w-full sm:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Types</SelectItem>
                <SelectItem value="PURCHASE">PURCHASE</SelectItem>
                <SelectItem value="DONATION">DONATION</SelectItem>
              </SelectContent>
            </Select>
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(0);
              }}
              placeholder="Search reference or source..."
              className="w-full sm:w-56"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            columns={recordColumns}
            data={recordsQuery.data?.content ?? []}
            rowKey={(row) => String(row.id)}
            isLoading={recordsQuery.isLoading}
            errorMessage={
              recordsQuery.isError ? formatQueryError(recordsQuery.error) : null
            }
            onRetry={() => void recordsQuery.refetch()}
            emptyTitle="No receiving records found"
            emptyDescription="Record a purchase or donation intake above to begin asset onboarding."
          />
          <Pagination
            page={page}
            pageSize={pageSize}
            totalPages={recordsQuery.data?.totalPages ?? 0}
            totalElements={recordsQuery.data?.totalElements ?? 0}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="receiving records"
            isLoading={recordsQuery.isFetching}
          />
        </CardContent>
      </Card>

      {selectedRecordId ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Selected Receipt Details (#{selectedRecordId})
            </CardTitle>
            <CardDescription>
              Line items belonging to this receiving record and next verification handoff.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {detailQuery.isLoading ? (
              <LoadingState label="Loading receipt items..." />
            ) : detailQuery.data ? (
              <>
                <WorkflowStepper
                  title={`Intake Reference: ${detailQuery.data.receivingReference}`}
                  reference={`${detailQuery.data.receivingType} · Received ${detailQuery.data.receivedDate}`}
                  currentStatusLabel={detailQuery.data.status}
                  nextStepSummary="Verify pending received items in Pending Verification; verified items proceed to Asset Officer for Fixed Asset qualification and registration."
                  steps={[
                    {
                      key: "intake",
                      label: "Store Intake Recorded",
                      actor: "STORE_OFFICER",
                      state: "completed",
                      timestamp: detailQuery.data.createdAt,
                      detail: detailQuery.data.sourceName,
                    },
                    {
                      key: "verify",
                      label: "Item Verification",
                      actor: "STORE_OFFICER / ASSET_OFFICER",
                      state: detailQuery.data.items.some(
                        (i) => i.verificationStatus === "PENDING",
                      )
                        ? "current"
                        : "completed",
                      detail: `${detailQuery.data.items.filter((i) => i.verificationStatus === "VERIFIED").length}/${detailQuery.data.items.length} verified`,
                    },
                    {
                      key: "qualify",
                      label: "Fixed Asset Qualification",
                      actor: "ASSET_OFFICER",
                      state: detailQuery.data.items.some(
                        (i) => i.qualificationStatus === "FIXED_ASSET",
                      )
                        ? "completed"
                        : "upcoming",
                    },
                    {
                      key: "register",
                      label: "Asset Registration",
                      actor: "ASSET_OFFICER",
                      state: detailQuery.data.items.some(
                        (i) => i.qualifiedAssetId !== null,
                      )
                        ? "completed"
                        : "upcoming",
                    },
                  ]}
                />

                <DataTable
                  columns={itemColumns}
                  data={paginatedLineItems.items}
                  rowKey={(row) => String(row.id)}
                  emptyTitle="No line items in record"
                  emptyDescription="Add an item line below."
                />
                <Pagination
                  page={paginatedLineItems.page}
                  pageSize={paginatedLineItems.size}
                  totalPages={paginatedLineItems.totalPages}
                  totalElements={paginatedLineItems.totalElements}
                  onPageChange={itemsPagination.setPage}
                  onPageSizeChange={itemsPagination.setSize}
                  itemLabel="line items"
                />

                {canCreate ? (
                  <form
                    onSubmit={handleAddItem}
                    className="grid gap-3 rounded-lg border bg-muted/20 p-3 sm:grid-cols-12 sm:items-end"
                  >
                    <div className="sm:col-span-3">
                      <FormField htmlFor="extra-name" label="Add Item to Receipt" required>
                        <Input
                          id="extra-name"
                          value={extraItem.itemName}
                          onChange={(e) =>
                            setExtraItem((p) => ({
                              ...p,
                              itemName: e.target.value,
                            }))
                          }
                          placeholder="Item name"
                          required
                        />
                      </FormField>
                    </div>
                    <div className="sm:col-span-3">
                      <FormField htmlFor="extra-desc" label="Description">
                        <Input
                          id="extra-desc"
                          value={extraItem.description}
                          onChange={(e) =>
                            setExtraItem((p) => ({
                              ...p,
                              description: e.target.value,
                            }))
                          }
                        />
                      </FormField>
                    </div>
                    <div className="sm:col-span-2">
                      <FormField htmlFor="extra-qty" label="Qty" required>
                        <Input
                          id="extra-qty"
                          type="number"
                          min={1}
                          value={extraItem.quantity}
                          onChange={(e) =>
                            setExtraItem((p) => ({
                              ...p,
                              quantity: e.target.value,
                            }))
                          }
                          required
                        />
                      </FormField>
                    </div>
                    <div className="sm:col-span-2">
                      <FormField htmlFor="extra-cost" label="Unit Cost">
                        <Input
                          id="extra-cost"
                          type="number"
                          min={0}
                          step="0.01"
                          value={extraItem.unitCost}
                          onChange={(e) =>
                            setExtraItem((p) => ({
                              ...p,
                              unitCost: e.target.value,
                            }))
                          }
                          placeholder="0.00"
                        />
                      </FormField>
                    </div>
                    <div className="sm:col-span-2">
                      <Button type="submit" disabled={addingItem} className="w-full">
                        <Plus className="size-4" aria-hidden="true" />
                        <span>{addingItem ? "Adding..." : "Add Item"}</span>
                      </Button>
                    </div>
                  </form>
                ) : null}
              </>
            ) : (
              <EmptyState
                title="Receipt not found"
                description="Unable to load receipt details."
              />
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}