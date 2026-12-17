"use client";

import { useCallback, useState } from "react";
import { DEFAULT_PAGE_SIZE } from "./pagination.types";

export interface PaginationState {
  page: number;
  size: number;
  setPage: (nextPage: number) => void;
  setSize: (nextSize: number) => void;
  resetPage: () => void;
}

/**
 * Shared zero-based pagination hook that resets to page 0 whenever page size
 * changes so out-of-range page numbers are prevented.
 */
export function usePagination(
  initialSize: number = DEFAULT_PAGE_SIZE,
): PaginationState {
  const safeInitialSize = Math.max(1, Math.floor(initialSize || DEFAULT_PAGE_SIZE));
  const [page, setPageState] = useState(0);
  const [size, setSizeState] = useState(safeInitialSize);

  const setPage = useCallback((nextPage: number) => {
    const normalized = Number.isFinite(nextPage)
      ? Math.max(0, Math.floor(nextPage))
      : 0;
    setPageState(normalized);
  }, []);

  const setSize = useCallback((nextSize: number) => {
    const normalized =
      Number.isFinite(nextSize) && nextSize > 0
        ? Math.floor(nextSize)
        : DEFAULT_PAGE_SIZE;
    setSizeState(normalized);
    setPageState(0);
  }, []);

  const resetPage = useCallback(() => {
    setPageState(0);
  }, []);

  return {
    page,
    size,
    setPage,
    setSize,
    resetPage,
  };
}

