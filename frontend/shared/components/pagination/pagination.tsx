"use client";

import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import {
  DEFAULT_PAGE_SIZE,
  PAGE_SIZE_OPTIONS,
  clampPage,
  getPaginationRange,
  getVisiblePageItems,
} from "./pagination.types";

export interface PaginationProps {
  page: number;
  pageSize?: number;
  totalPages: number;
  totalElements: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextSize: number) => void;
  pageSizeOptions?: readonly number[];
  itemLabel?: string;
  isLoading?: boolean;
  showFirstLast?: boolean;
  showPageSizeSelector?: boolean;
  showWhenEmpty?: boolean;
  className?: string;
}

export function Pagination({
  page,
  pageSize = DEFAULT_PAGE_SIZE,
  totalPages,
  totalElements,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = PAGE_SIZE_OPTIONS,
  itemLabel = "records",
  isLoading = false,
  showFirstLast = true,
  showPageSizeSelector,
  showWhenEmpty = false,
  className,
}: PaginationProps) {
  const safeTotalElements = Math.max(0, Math.floor(totalElements || 0));
  const safePageSize = Math.max(1, Math.floor(pageSize || DEFAULT_PAGE_SIZE));
  const derivedTotalPages =
    totalPages > 0
      ? Math.floor(totalPages)
      : safeTotalElements > 0
        ? Math.ceil(safeTotalElements / safePageSize)
        : 0;

  if (safeTotalElements === 0 && !showWhenEmpty) {
    return null;
  }

  const effectiveTotalPages = Math.max(1, derivedTotalPages);
  const currentPage = clampPage(page, effectiveTotalPages);
  const { start, end, total } = getPaginationRange(
    currentPage,
    safePageSize,
    safeTotalElements,
  );
  const pageItems =
    safeTotalElements > 0
      ? getVisiblePageItems(currentPage, effectiveTotalPages)
      : [];

  const isFirst = currentPage <= 0 || safeTotalElements === 0;
  const isLast =
    currentPage >= effectiveTotalPages - 1 || safeTotalElements === 0;
  const shouldShowSizeSelect =
    showPageSizeSelector ?? Boolean(onPageSizeChange);

  const normalizedOptions = Array.from(
    new Set([...pageSizeOptions, safePageSize]),
  ).sort((a, b) => a - b);

  const handleSelectPage = (targetPage: number) => {
    const clamped = clampPage(targetPage, effectiveTotalPages);
    if (clamped !== currentPage) {
      onPageChange(clamped);
    }
  };

  return (
    <nav
      aria-label="Table pagination"
      aria-busy={isLoading || undefined}
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border/80 bg-card px-3 py-2.5 text-xs text-muted-foreground shadow-2xs sm:flex-row sm:items-center sm:justify-between sm:px-4 sm:py-3",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start sm:gap-3">
        <span className="font-medium tabular-nums text-foreground/90">
          {total === 0
            ? `Showing 0 of 0 ${itemLabel}`
            : `Showing ${start}–${end} of ${total} ${itemLabel}`}
        </span>

        {shouldShowSizeSelect && onPageSizeChange ? (
          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
            <span>Rows</span>
            <select
              aria-label="Rows per page"
              value={safePageSize}
              disabled={isLoading}
              onChange={(event) => {
                const next = Number(event.target.value);
                if (Number.isFinite(next) && next > 0) {
                  onPageSizeChange(next);
                }
              }}
              className="h-8 rounded-lg border border-input bg-card px-2 text-xs font-medium text-foreground shadow-2xs transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {normalizedOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1 sm:justify-end sm:gap-1.5">
        {showFirstLast ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="First page"
            title="First page"
            disabled={isLoading || isFirst}
            onClick={() => handleSelectPage(0)}
            className="hidden h-8 px-2 sm:inline-flex"
          >
            <ChevronsLeft className="size-3.5" aria-hidden="true" />
          </Button>
        ) : null}

        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Previous page"
          disabled={isLoading || isFirst}
          onClick={() => handleSelectPage(currentPage - 1)}
          className="h-8 gap-1 px-2 sm:px-2.5"
        >
          <ChevronLeft className="size-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Previous</span>
        </Button>

        {pageItems.map((item) => {
          if (item === "ellipsis-start" || item === "ellipsis-end") {
            return (
              <span
                key={item}
                aria-hidden="true"
                className="px-1.5 text-xs font-medium text-muted-foreground select-none"
              >
                …
              </span>
            );
          }

          const isCurrent = item === currentPage;
          return (
            <Button
              key={item}
              type="button"
              variant={isCurrent ? "default" : "outline"}
              size="sm"
              aria-label={`Page ${item + 1}`}
              aria-current={isCurrent ? "page" : undefined}
              disabled={isLoading}
              onClick={() => handleSelectPage(item)}
              className={cn(
                "h-8 min-w-7 px-2 tabular-nums sm:min-w-8 sm:px-2.5",
                isCurrent
                  ? "bg-primary font-semibold text-primary-foreground shadow-xs hover:bg-primary/95"
                  : "text-foreground hover:border-primary/40 hover:bg-muted/70",
              )}
            >
              {item + 1}
            </Button>
          );
        })}

        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Next page"
          disabled={isLoading || isLast}
          onClick={() => handleSelectPage(currentPage + 1)}
          className="h-8 gap-1 px-2 sm:px-2.5"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </Button>

        {showFirstLast ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Last page"
            title="Last page"
            disabled={isLoading || isLast}
            onClick={() => handleSelectPage(effectiveTotalPages - 1)}
            className="hidden h-8 px-2 sm:inline-flex"
          >
            <ChevronsRight className="size-3.5" aria-hidden="true" />
          </Button>
        ) : null}
      </div>
    </nav>
  );
}

