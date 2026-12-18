"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { Pagination } from "@/shared/components/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/shared/components/feedback/empty-state";
import { ErrorState } from "@/shared/components/feedback/error-state";
import { LoadingState } from "@/shared/components/feedback/loading-state";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
}

const MOBILE_MEDIA_QUERY = "(max-width: 639px)";

function subscribeMobileQuery(callback: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mql = window.matchMedia(MOBILE_MEDIA_QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getMobileQuerySnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
}

function useIsMobileViewport(): boolean {
  return useSyncExternalStore(
    subscribeMobileQuery,
    getMobileQuerySnapshot,
    () => false,
  );
}

interface DataTableProps<T> {
  columns: readonly DataTableColumn<T>[];
  data: readonly T[];
  rowKey: (row: T, index: number) => string | number;
  loading?: boolean;
  isLoading?: boolean;
  error?: string | null;
  errorMessage?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  caption?: string;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  loading = false,
  isLoading = false,
  error = null,
  errorMessage = null,
  onRetry,
  emptyTitle = "No records available",
  emptyDescription = "Records will appear here once connected to backend data.",
  caption,
}: DataTableProps<T>) {
  const effectiveLoading = loading || isLoading;
  const effectiveError = error ?? errorMessage;
  const isMobile = useIsMobileViewport();

  if (effectiveLoading) {
    return <LoadingState rows={4} label="Loading table data..." />;
  }

  if (effectiveError) {
    return <ErrorState message={effectiveError} onRetry={onRetry} />;
  }

  if (data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  if (isMobile) {
    const actionsCol = columns.find(
      (col) =>
        col.key.toLowerCase() === "actions" ||
        col.header.toLowerCase() === "actions",
    );
    const dataCols = columns.filter((col) => col !== actionsCol);
    const primaryCol = dataCols[0];
    const summaryCols = dataCols.slice(1, 4);
    const secondaryCols = dataCols.slice(4);

    return (
      <div className="space-y-3" aria-label={caption}>
        {data.map((row, index) => (
          <div
            key={rowKey(row, index)}
            className="min-w-0 space-y-2.5 rounded-xl border border-border/90 bg-card p-3.5 shadow-xs"
          >
            {primaryCol ? (
              <div className="min-w-0 border-b border-border/60 pb-2">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  {primaryCol.header}
                </p>
                <div className="mt-0.5 min-w-0 wrap-break-word text-sm font-medium text-foreground">
                  {primaryCol.cell(row)}
                </div>
              </div>
            ) : null}

            {summaryCols.length > 0 ? (
              <dl className="grid grid-cols-1 gap-2 text-xs">
                {summaryCols.map((col) => (
                  <div
                    key={col.key}
                    className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 min-w-0"
                  >
                    <dt className="shrink-0 font-medium text-muted-foreground">
                      {col.header}
                    </dt>
                    <dd className="min-w-0 max-w-full wrap-break-word text-right text-foreground">
                      {col.cell(row)}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}

            {secondaryCols.length > 0 ? (
              <details className="rounded-lg border border-border/60 bg-muted/30 px-2.5 py-1.5 text-xs">
                <summary className="cursor-pointer font-medium text-primary select-none">
                  More details ({secondaryCols.length})
                </summary>
                <dl className="mt-2 space-y-1.5 border-t border-border/50 pt-2">
                  {secondaryCols.map((col) => (
                    <div
                      key={col.key}
                      className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 min-w-0"
                    >
                      <dt className="shrink-0 font-medium text-muted-foreground">
                        {col.header}
                      </dt>
                      <dd className="min-w-0 max-w-full wrap-break-word text-right text-foreground">
                        {col.cell(row)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </details>
            ) : null}

            {actionsCol ? (
              <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-2.5">
                {actionsCol.cell(row)}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 overflow-x-auto rounded-xl border border-border/90 bg-card shadow-xs">
      <Table>
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <TableHeader>
          <TableRow>
            {columns.map((col) => (
              <TableHead key={col.key} className={col.className}>
                {col.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((row, index) => (
            <TableRow key={rowKey(row, index)}>
              {columns.map((col) => (
                <TableCell key={col.key} className={col.className}>
                  {col.cell(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

interface PaginationControlsProps {
  page: number;
  pageSize?: number;
  totalPages: number;
  totalElements: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextSize: number) => void;
  pageSizeOptions?: readonly number[];
  itemLabel?: string;
  isLoading?: boolean;
  showWhenEmpty?: boolean;
}

export function PaginationControls({
  page,
  pageSize,
  totalPages,
  totalElements,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions,
  itemLabel,
  isLoading,
  showWhenEmpty,
}: PaginationControlsProps) {
  return (
    <Pagination
      page={page}
      pageSize={pageSize}
      totalPages={totalPages}
      totalElements={totalElements}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      pageSizeOptions={pageSizeOptions}
      itemLabel={itemLabel}
      isLoading={isLoading}
      showWhenEmpty={showWhenEmpty}
    />
  );
}

