import { useMemo, useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SearchInput } from "@/shared/components/forms/search-input";
import {
  DEFAULT_PAGE_SIZE,
  Pagination,
  clampPage,
  extractPageMeta,
  getPaginationRange,
  getVisiblePageItems,
  paginateClientItems,
  usePagination,
} from "@/shared/components/pagination";

interface SampleItem {
  id: number;
  name: string;
  status: "ACTIVE" | "INACTIVE";
}

function SearchFilterPaginationHarness({
  items,
}: {
  items: readonly SampleItem[];
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const { page, size, setPage, setSize, resetPage } = usePagination(10);

  const filtered = useMemo(
    () =>
      items
        .filter((item) =>
          status === "ALL" ? true : item.status === status,
        )
        .filter((item) =>
          item.name.toLowerCase().includes(search.trim().toLowerCase()),
        )
        .sort((a, b) => a.id - b.id),
    [items, search, status],
  );

  const paged = paginateClientItems(filtered, page, size);

  return (
    <div>
      <SearchInput
        value={search}
        onChange={(value) => {
          setSearch(value);
          resetPage();
        }}
        label="Search items"
      />
      <select
        aria-label="Filter status"
        value={status}
        onChange={(event) => {
          setStatus(event.target.value as "ALL" | "ACTIVE" | "INACTIVE");
          resetPage();
        }}
      >
        <option value="ALL">ALL</option>
        <option value="ACTIVE">ACTIVE</option>
        <option value="INACTIVE">INACTIVE</option>
      </select>
      <ul>
        {paged.items.map((item) => (
          <li key={item.id}>{item.name}</li>
        ))}
      </ul>
      <Pagination
        page={paged.page}
        pageSize={paged.size}
        totalPages={paged.totalPages}
        totalElements={paged.totalElements}
        onPageChange={setPage}
        onPageSizeChange={setSize}
        itemLabel="items"
        showWhenEmpty
      />
    </div>
  );
}

describe("Shared pagination helpers and component", () => {
  it("clamps invalid, negative, and out-of-range page numbers safely", () => {
    expect(clampPage(-5, 4)).toBe(0);
    expect(clampPage(Number.NaN, 4)).toBe(0);
    expect(clampPage(99, 4)).toBe(3);
    expect(clampPage(2, 0)).toBe(0);
  });

  it("computes accurate 1-based record ranges across pages", () => {
    expect(getPaginationRange(0, 10, 0)).toEqual({ start: 0, end: 0, total: 0 });
    expect(getPaginationRange(0, 10, 156)).toEqual({
      start: 1,
      end: 10,
      total: 156,
    });
    expect(getPaginationRange(15, 10, 156)).toEqual({
      start: 151,
      end: 156,
      total: 156,
    });
  });

  it("builds ellipsis markers when total pages exceed compact slot window", () => {
    expect(getVisiblePageItems(0, 16)).toEqual([
      0,
      1,
      "ellipsis-end",
      15,
    ]);
    expect(getVisiblePageItems(8, 16)).toEqual([
      0,
      "ellipsis-start",
      7,
      8,
      9,
      "ellipsis-end",
      15,
    ]);
  });

  it("slices client arrays without duplicating or skipping records", () => {
    const dataset = Array.from({ length: 23 }, (_, idx) => ({ id: idx + 1 }));
    const p1 = paginateClientItems(dataset, 0, DEFAULT_PAGE_SIZE);
    const p2 = paginateClientItems(dataset, 1, DEFAULT_PAGE_SIZE);
    const p3 = paginateClientItems(dataset, 2, DEFAULT_PAGE_SIZE);

    expect(p1.items.map((x) => x.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(p2.items.map((x) => x.id)).toEqual([
      11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
    ]);
    expect(p3.items.map((x) => x.id)).toEqual([21, 22, 23]);
    expect(p3.last).toBe(true);
  });

  it("normalizes Spring Data and PageResponse pagination metadata", () => {
    expect(
      extractPageMeta({ number: 2, size: 20, totalElements: 55, totalPages: 3 }),
    ).toEqual({
      page: 2,
      size: 20,
      totalElements: 55,
      totalPages: 3,
    });
  });

  it("renders numbered pages, ARIA state, First/Prev/Next/Last, and page size options", () => {
    const onPageChange = vi.fn();
    const onPageSizeChange = vi.fn();

    render(
      <Pagination
        page={1}
        pageSize={10}
        totalPages={16}
        totalElements={156}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        itemLabel="assets"
      />,
    );

    expect(screen.getByText("Showing 11–20 of 156 assets")).toBeInTheDocument();

    const activePageButton = screen.getByRole("button", { name: "Page 2" });
    expect(activePageButton).toHaveAttribute("aria-current", "page");
    expect(activePageButton.className).toContain("bg-primary");

    fireEvent.click(screen.getByRole("button", { name: "First page" }));
    expect(onPageChange).toHaveBeenCalledWith(0);

    fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
    expect(onPageChange).toHaveBeenCalledWith(0);

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(onPageChange).toHaveBeenCalledWith(2);

    fireEvent.click(screen.getByRole("button", { name: "Last page" }));
    expect(onPageChange).toHaveBeenCalledWith(15);

    fireEvent.change(screen.getByLabelText("Rows per page"), {
      target: { value: "50" },
    });
    expect(onPageSizeChange).toHaveBeenCalledWith(50);
  });

  it("disables navigation buttons appropriately on single-page and boundary pages", () => {
    const onPageChange = vi.fn();
    const { rerender } = render(
      <Pagination
        page={0}
        pageSize={10}
        totalPages={1}
        totalElements={4}
        onPageChange={onPageChange}
      />,
    );

    expect(screen.getByText("Showing 1–4 of 4 records")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "First page" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Previous page" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Last page" })).toBeDisabled();

    rerender(
      <Pagination
        page={2}
        pageSize={10}
        totalPages={3}
        totalElements={25}
        onPageChange={onPageChange}
      />,
    );

    expect(screen.getByText("Showing 21–25 of 25 records")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Previous page" }),
    ).not.toBeDisabled();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Last page" })).toBeDisabled();
  });

  it("integrates search, filter, sort, and page size changes while resetting page safely", () => {
    const items: SampleItem[] = Array.from({ length: 35 }, (_, idx) => ({
      id: idx + 1,
      name: `Asset-${String(idx + 1).padStart(2, "0")}`,
      status: idx < 25 ? "ACTIVE" : "INACTIVE",
    }));

    render(<SearchFilterPaginationHarness items={items} />);

    // Move to page 2
    fireEvent.click(screen.getByRole("button", { name: "Page 2" }));
    expect(screen.getByText("Showing 11–20 of 35 items")).toBeInTheDocument();
    expect(screen.getByText("Asset-11")).toBeInTheDocument();

    // Filter by ACTIVE (25 items) -> must reset to page 1 (Showing 1-10 of 25)
    fireEvent.change(screen.getByLabelText("Filter status"), {
      target: { value: "ACTIVE" },
    });
    expect(screen.getByText("Showing 1–10 of 25 items")).toBeInTheDocument();

    // Change page size to 20 -> navigate to page 2 -> must preserve filter and show 21-25
    fireEvent.change(screen.getByLabelText("Rows per page"), {
      target: { value: "20" },
    });
    expect(screen.getByText("Showing 1–20 of 25 items")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("Showing 21–25 of 25 items")).toBeInTheDocument();
    expect(screen.getByText("Asset-25")).toBeInTheDocument();

    // Search narrows to single impossible item -> shows empty summary safely
    fireEvent.change(screen.getByLabelText("Search items"), {
      target: { value: "NON_EXISTENT" },
    });
    expect(screen.getByText("Showing 0 of 0 items")).toBeInTheDocument();
  });
});

