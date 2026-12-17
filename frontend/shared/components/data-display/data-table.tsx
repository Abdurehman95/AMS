import type { ReactNode } from "react";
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

  if (effectiveLoading) {
    return <LoadingState rows={4} label="Loading table data..." />;
  }

  if (effectiveError) {
    return <ErrorState message={effectiveError} onRetry={onRetry} />;
  }

  if (data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="w-full overflow-x-auto rounded-xl border border-border/90 bg-card shadow-xs">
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

