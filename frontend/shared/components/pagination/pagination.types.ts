import type { PageResponse } from "@/services/types/api.types";

export const DEFAULT_PAGE_SIZE = 10;

export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

export type PaginationPageItem = number | "ellipsis-start" | "ellipsis-end";

export interface PaginationRange {
  start: number;
  end: number;
  total: number;
}

export interface ClientPageResult<T> extends PageResponse<T> {
  items: T[];
}

/**
 * Clamp a zero-based page index so negative, non-finite, or out-of-range
 * values resolve safely inside `[0, Math.max(0, totalPages - 1)]`.
 */
export function clampPage(page: number, totalPages: number): number {
  if (!Number.isFinite(page) || totalPages <= 0) {
    return 0;
  }
  const normalized = Math.floor(page);
  return Math.min(Math.max(0, normalized), Math.max(0, Math.floor(totalPages) - 1));
}

/**
 * Compute 1-based record display bounds (`Showing X-Y of Z records`).
 */
export function getPaginationRange(
  page: number,
  pageSize: number,
  totalElements: number,
): PaginationRange {
  const safeTotal = Math.max(0, Math.floor(totalElements || 0));
  if (safeTotal === 0) {
    return { start: 0, end: 0, total: 0 };
  }
  const safeSize = Math.max(1, Math.floor(pageSize || DEFAULT_PAGE_SIZE));
  const totalPages = Math.max(1, Math.ceil(safeTotal / safeSize));
  const safePage = clampPage(page, totalPages);
  const start = safePage * safeSize + 1;
  const end = Math.min(safeTotal, (safePage + 1) * safeSize);
  return { start, end, total: safeTotal };
}

/**
 * Build zero-based page button indices and ellipsis markers for compact
 * pagination navigation regardless of total page count.
 */
export function getVisiblePageItems(
  currentPage: number,
  totalPages: number,
  siblingCount = 1,
): PaginationPageItem[] {
  const safeTotalPages = Math.max(1, Math.floor(totalPages || 1));
  const safeCurrent = clampPage(currentPage, safeTotalPages);
  const totalSlots = siblingCount * 2 + 5;

  if (safeTotalPages <= totalSlots) {
    return Array.from({ length: safeTotalPages }, (_, index) => index);
  }

  const leftSibling = Math.max(safeCurrent - siblingCount, 1);
  const rightSibling = Math.min(safeCurrent + siblingCount, safeTotalPages - 2);
  const showLeftEllipsis = leftSibling > 1;
  const showRightEllipsis = rightSibling < safeTotalPages - 2;

  const items: PaginationPageItem[] = [0];

  if (showLeftEllipsis) {
    items.push("ellipsis-start");
  } else {
    for (let i = 1; i < leftSibling; i += 1) {
      items.push(i);
    }
  }

  for (let i = leftSibling; i <= rightSibling; i += 1) {
    items.push(i);
  }

  if (showRightEllipsis) {
    items.push("ellipsis-end");
  } else {
    for (let i = rightSibling + 1; i < safeTotalPages - 1; i += 1) {
      items.push(i);
    }
  }

  items.push(safeTotalPages - 1);
  return items;
}

/**
 * Safely slice an unpaginated client collection into a Spring-compatible
 * page structure. Used only where backend endpoints do not support `page`/`size`.
 */
export function paginateClientItems<T>(
  source: readonly T[],
  requestedPage: number,
  requestedSize: number = DEFAULT_PAGE_SIZE,
): ClientPageResult<T> {
  const totalElements = source.length;
  const size = Math.max(1, Math.floor(requestedSize || DEFAULT_PAGE_SIZE));
  const totalPages = totalElements === 0 ? 0 : Math.ceil(totalElements / size);
  const page = clampPage(requestedPage, totalPages);
  const start = page * size;
  const content = source.slice(start, start + size);

  return {
    items: content,
    content,
    page,
    size,
    totalElements,
    totalPages,
    first: page === 0,
    last: totalPages === 0 || page >= totalPages - 1,
  };
}

/**
 * Extract normalized zero-based pagination metadata from Spring Data or custom
 * `PageResponse` payloads (`page` or `number`).
 */
export function extractPageMeta(
  response: (Partial<PageResponse<unknown>> & { number?: number }) | undefined,
  fallbackPage = 0,
  fallbackSize = DEFAULT_PAGE_SIZE,
) {
  const size = Math.max(1, response?.size ?? fallbackSize);
  const totalElements = Math.max(0, response?.totalElements ?? 0);
  const derivedTotalPages =
    totalElements > 0 ? Math.ceil(totalElements / size) : 0;
  const totalPages = Math.max(response?.totalPages ?? derivedTotalPages, 0);
  const rawPage = response?.page ?? response?.number ?? fallbackPage;
  const page = clampPage(rawPage, Math.max(totalPages, 1));

  return {
    page,
    size,
    totalElements,
    totalPages,
  };
}

