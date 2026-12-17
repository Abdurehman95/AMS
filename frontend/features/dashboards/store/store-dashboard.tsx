"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Clock, Gift, PackageCheck, ShoppingBag } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  ReceivedItem,
  ReceivingRecord,
  ReceivingType,
} from "@/entities/receiving/model/receiving.types";
import type { SparePart } from "@/entities/maintenance/model/maintenance.types";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/components/data-display/data-table";
import { ResponsiveCardGrid } from "@/shared/components/data-display/responsive-card-grid";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { SearchInput } from "@/shared/components/forms/search-input";
import {
  useReceivedItemsQuery,
  useReceivingRecordsQuery,
  useSparePartsQuery,
} from "@/shared/hooks/use-dashboard-queries";
import { DistributionChartWidget } from "@/widgets/charts";
import {
  DashboardSectionHeading,
  QuickActionsPanel,
  StatsOverviewGrid,
  type DashboardStatItem,
} from "@/widgets/dashboard-stats";
import { formatQueryError } from "@/features/dashboards/shared/format-error";

const RECEIVING_COLUMNS: readonly DataTableColumn<ReceivingRecord>[] = [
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
    cell: (row) => (
      <StatusBadge
        label={row.receivingType}
        tone={row.receivingType === "PURCHASE" ? "info" : "success"}
      />
    ),
  },
  {
    key: "source",
    header: "Source / Supplier",
    cell: (row) => row.sourceName,
  },
  {
    key: "date",
    header: "Received Date",
    cell: (row) => (
      <span className="text-xs text-muted-foreground">{row.receivedDate}</span>
    ),
  },
  {
    key: "status",
    header: "Status",
    cell: (row) => (
      <StatusBadge
        label={row.status}
        tone={row.status === "COMPLETED" ? "success" : "warning"}
      />
    ),
  },
];

const PENDING_ITEM_COLUMNS: readonly DataTableColumn<ReceivedItem>[] = [
  {
    key: "item",
    header: "Item Name",
    cell: (row) => (
      <div>
        <div className="font-medium">{row.itemName}</div>
        <div className="font-mono text-xs text-muted-foreground">
          {row.receivingReference}
        </div>
      </div>
    ),
  },
  {
    key: "qty",
    header: "Qty",
    cell: (row) => <span className="font-mono">{row.quantity}</span>,
  },
  {
    key: "verification",
    header: "Verification",
    cell: (row) => <StatusBadge label={row.verificationStatus} tone="warning" />,
  },
  {
    key: "date",
    header: "Received",
    cell: (row) => (
      <span className="text-xs text-muted-foreground">{row.receivedDate}</span>
    ),
  },
];

const SPARE_PART_COLUMNS: readonly DataTableColumn<SparePart>[] = [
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
    cell: (row) => row.partName,
  },
  {
    key: "qty",
    header: "Available",
    cell: (row) => (
      <span className="font-mono text-xs">
        {row.availableQuantity} {row.unitOfMeasure}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    cell: (row) => (
      <StatusBadge
        label={row.status}
        tone={row.status === "ACTIVE" ? "success" : "neutral"}
      />
    ),
  },
];

export function StoreDashboard() {
  const [typeFilter, setTypeFilter] = useState<"ALL" | ReceivingType>("ALL");
  const [searchTerm, setSearchTerm] = useState("");

  const purchaseCountQuery = useReceivingRecordsQuery({
    receivingType: "PURCHASE",
    page: 0,
    size: 1,
  });
  const donationCountQuery = useReceivingRecordsQuery({
    receivingType: "DONATION",
    page: 0,
    size: 1,
  });
  const recordsQuery = useReceivingRecordsQuery({
    receivingType: typeFilter === "ALL" ? undefined : typeFilter,
    query: searchTerm.trim() || undefined,
    page: 0,
    size: 20,
  });
  const pendingItemsQuery = useReceivedItemsQuery({
    verificationStatus: "PENDING",
    page: 0,
    size: 20,
  });
  const verifiedItemsQuery = useReceivedItemsQuery({
    verificationStatus: "VERIFIED",
    page: 0,
    size: 1,
  });
  const sparePartsQuery = useSparePartsQuery({ page: 0, size: 15 });

  const purchaseTotal = purchaseCountQuery.data?.totalElements ?? 0;
  const donationTotal = donationCountQuery.data?.totalElements ?? 0;
  const pendingVerifyTotal = pendingItemsQuery.data?.totalElements ?? 0;
  const verifiedTotal = verifiedItemsQuery.data?.totalElements ?? 0;

  const stats: DashboardStatItem[] = [
    {
      id: "purchases",
      title: "Purchase Records",
      value: purchaseTotal,
      description: "Procurement receiving vouchers",
      icon: <ShoppingBag className="size-4" aria-hidden="true" />,
      href: "#acquisitions",
    },
    {
      id: "donations",
      title: "Donation Records",
      value: donationTotal,
      description: "Donor / grant asset receipts",
      icon: <Gift className="size-4" aria-hidden="true" />,
      href: "#acquisitions",
    },
    {
      id: "awaiting-verification",
      title: "Awaiting Verification",
      value: pendingVerifyTotal,
      description: "Received items pending verification",
      icon: <Clock className="size-4" aria-hidden="true" />,
      accent: "orange",
      href: "#verification",
    },
    {
      id: "verified-items",
      title: "Verified Items",
      value: verifiedTotal,
      description: "Ready for Asset Officer qualification",
      icon: <CheckCircle2 className="size-4" aria-hidden="true" />,
      href: "#verification",
    },
  ];

  const acquisitionChart = useMemo(() => {
    const items = [];
    if (purchaseTotal > 0) {
      items.push({
        key: "PURCHASE",
        label: "Purchases",
        count: purchaseTotal,
        tone: "info" as const,
      });
    }
    if (donationTotal > 0) {
      items.push({
        key: "DONATION",
        label: "Donations",
        count: donationTotal,
        tone: "success" as const,
      });
    }
    return items;
  }, [donationTotal, purchaseTotal]);

  const verificationChart = useMemo(() => {
    const items = [];
    if (pendingVerifyTotal > 0) {
      items.push({
        key: "PENDING",
        label: "Pending Verification",
        count: pendingVerifyTotal,
        tone: "warning" as const,
      });
    }
    if (verifiedTotal > 0) {
      items.push({
        key: "VERIFIED",
        label: "Verified",
        count: verifiedTotal,
        tone: "success" as const,
      });
    }
    return items;
  }, [pendingVerifyTotal, verifiedTotal]);

  const statsLoading =
    purchaseCountQuery.isLoading &&
    donationCountQuery.isLoading &&
    pendingItemsQuery.isLoading;

  return (
    <div className="space-y-8">
      <DashboardSectionHeading
        id="acquisitions"
        title="Acquisition Overview"
        description="Store receiving records for purchases and donations."
      />

      <StatsOverviewGrid items={stats} loading={statsLoading} columns={4} />

      <ResponsiveCardGrid columns={2}>
        <DistributionChartWidget
          title="Purchases vs Donations"
          description="Breakdown by receiving type from /api/v1/receiving-records."
          data={acquisitionChart}
          variant="donut"
          loading={purchaseCountQuery.isLoading || donationCountQuery.isLoading}
          error={
            formatQueryError(purchaseCountQuery.error) ??
            formatQueryError(donationCountQuery.error)
          }
          onRetry={() => {
            void purchaseCountQuery.refetch();
            void donationCountQuery.refetch();
          }}
          emptyTitle="No acquisition records yet"
          emptyDescription="Purchase and donation counts will populate once recorded."
        />
        <DistributionChartWidget
          title="Verification Progress"
          description="Store inspection status across /api/v1/received-items."
          data={verificationChart}
          variant="bar"
          loading={pendingItemsQuery.isLoading || verifiedItemsQuery.isLoading}
          error={
            formatQueryError(pendingItemsQuery.error) ??
            formatQueryError(verifiedItemsQuery.error)
          }
          onRetry={() => {
            void pendingItemsQuery.refetch();
            void verifiedItemsQuery.refetch();
          }}
          emptyTitle="No received items recorded"
          emptyDescription="Received item verification metrics will appear here."
        />
      </ResponsiveCardGrid>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <PackageCheck className="size-4 text-primary" aria-hidden="true" />
                <span>Recent Receiving Records</span>
              </CardTitle>
              <CardDescription>
                Filter purchase and donation vouchers recorded by Store Officers.
              </CardDescription>
            </div>
            <Tabs
              value={typeFilter}
              onValueChange={(value) =>
                setTypeFilter(value as "ALL" | ReceivingType)
              }
            >
              <TabsList>
                <TabsTrigger value="ALL">All</TabsTrigger>
                <TabsTrigger value="PURCHASE">Purchases</TabsTrigger>
                <TabsTrigger value="DONATION">Donations</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          <div className="max-w-sm">
            <SearchInput
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Filter by reference or supplier..."
              label="Search receiving records"
            />
          </div>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={RECEIVING_COLUMNS}
            data={recordsQuery.data?.content ?? []}
            rowKey={(r) => r.id}
            loading={recordsQuery.isLoading}
            error={formatQueryError(recordsQuery.error)}
            onRetry={() => void recordsQuery.refetch()}
            emptyTitle="No matching receiving records"
            emptyDescription="Adjust filters or create a receiving record when P4 workflows are enabled."
            caption="Receiving records"
          />
        </CardContent>
      </Card>

      <DashboardSectionHeading
        id="verification"
        title="Pending Verification & Spare Parts"
        description="Items awaiting Store verification and registered workshop spare parts."
      />

      <ResponsiveCardGrid columns={2}>
        <Card>
          <CardHeader>
            <CardTitle>Items Awaiting Verification</CardTitle>
            <CardDescription>
              Pending verification items from /api/v1/received-items.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={PENDING_ITEM_COLUMNS}
              data={pendingItemsQuery.data?.content ?? []}
              rowKey={(item) => item.id}
              loading={pendingItemsQuery.isLoading}
              error={formatQueryError(pendingItemsQuery.error)}
              onRetry={() => void pendingItemsQuery.refetch()}
              emptyTitle="No items awaiting verification"
              emptyDescription="All currently recorded items have been processed."
              caption="Pending received items"
            />
          </CardContent>
        </Card>

        <Card id="spare-parts">
          <CardHeader>
            <CardTitle>Spare Parts Stock Overview</CardTitle>
            <CardDescription>
              Internal workshop spare parts from /api/v1/maintenance/spare-parts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={SPARE_PART_COLUMNS}
              data={sparePartsQuery.data?.content ?? []}
              rowKey={(part) => part.id}
              loading={sparePartsQuery.isLoading}
              error={formatQueryError(sparePartsQuery.error)}
              onRetry={() => void sparePartsQuery.refetch()}
              emptyTitle="No spare parts registered"
              emptyDescription="Spare parts inventory will populate once recorded."
              caption="Spare parts stock"
            />
          </CardContent>
        </Card>
      </ResponsiveCardGrid>

      <QuickActionsPanel
        actions={[
          {
            id: "qa-store-receiving",
            label: "Record Purchase / Donation",
            description: "Create receiving records and add received item lines",
            href: "/store/receiving",
          },
          {
            id: "qa-store-verify",
            label: "Verify Pending Items",
            description: "Approve or reject received items awaiting verification",
            href: "/store/verification",
          },
          {
            id: "qa-store-parts",
            label: "Spare Parts Stock",
            description: "Register and monitor internal workshop spare parts",
            href: "/store/spare-parts",
          },
        ]}
      />
    </div>
  );
}

