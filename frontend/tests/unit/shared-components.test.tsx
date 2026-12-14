import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { DataTable, PaginationControls } from "@/shared/components/data-display/data-table";
import { StatCard } from "@/shared/components/data-display/stat-card";
import { StatusBadge } from "@/shared/components/data-display/status-badge";
import { FormField } from "@/shared/components/forms/form-field";
import { SearchInput } from "@/shared/components/forms/search-input";
import { ConfirmationDialog } from "@/shared/components/overlays/confirmation-dialog";
import { AppShell, PageContainer, PageHeader } from "@/shared/layouts";
import { AppProviders } from "@/shared/providers/AppProviders";

vi.mock("next/navigation", () => ({
  usePathname: () => "/assets",
}));

function SearchHarness() {
  const [query, setQuery] = useState("Laptop");
  return <SearchInput value={query} onChange={setQuery} label="Search assets" />;
}

describe("P1 shared components and AppShell", () => {
  it("renders StatusBadge and StatCard", () => {
    render(
      <>
        <StatusBadge label="AVAILABLE" tone="success" />
        <StatCard title="Registered Assets" value={42} description="Snapshot" />
      </>,
    );

    expect(screen.getByText("AVAILABLE")).toBeInTheDocument();
    expect(screen.getByText("Registered Assets")).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();
  });

  it("renders DataTable empty, error+retry, and row states with pagination", () => {
    const onRetry = vi.fn();
    const onPageChange = vi.fn();

    const { rerender } = render(
      <DataTable
        columns={[{ key: "tag", header: "Tag", cell: (r: { id: number; tag: string }) => r.tag }]}
        data={[]}
        rowKey={(r) => r.id}
        emptyTitle="No assets"
      />,
    );
    expect(screen.getByText("No assets")).toBeInTheDocument();

    rerender(
      <DataTable
        columns={[{ key: "tag", header: "Tag", cell: (r: { id: number; tag: string }) => r.tag }]}
        data={[]}
        rowKey={(r) => r.id}
        error="Gateway timeout"
        onRetry={onRetry}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(
      <>
        <DataTable
          columns={[{ key: "tag", header: "Tag", cell: (r: { id: number; tag: string }) => r.tag }]}
          data={[{ id: 1, tag: "AST-001" }]}
          rowKey={(r) => r.id}
        />
        <PaginationControls
          page={0}
          totalPages={3}
          totalElements={25}
          onPageChange={onPageChange}
        />
      </>,
    );
    expect(screen.getByText("AST-001")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    expect(onPageChange).toHaveBeenCalledWith(1);
  });

  it("clears SearchInput and displays accessible FormField error", () => {
    render(
      <>
        <SearchHarness />
        <FormField id="asset-tag" label="Asset Tag" required error="Asset tag is required">
          <input id="asset-tag" defaultValue="" />
        </FormField>
      </>,
    );

    const input = screen.getByLabelText("Search assets");
    expect(input).toHaveValue("Laptop");
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(input).toHaveValue("");
    expect(screen.getByRole("alert")).toHaveTextContent("Asset tag is required");
  });

  it("triggers ConfirmationDialog confirm callback", () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmationDialog
        open
        title="Confirm Action"
        description="Proceed with operation?"
        onConfirm={onConfirm}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("renders AppShell with role navigation and sidebar collapse toggle", () => {
    render(
      <AppProviders>
        <AppShell initialRoles={["ASSET_OFFICER"]}>
          <PageContainer>
            <PageHeader title="Assets Workspace" badge="ASSET_OFFICER" />
          </PageContainer>
        </AppShell>
      </AppProviders>,
    );

    expect(screen.getByRole("heading", { name: "Assets Workspace" })).toBeInTheDocument();
    const sidebarNav = screen.getByRole("navigation", { name: "Primary navigation" });
    expect(within(sidebarNav).getByRole("link", { name: "Fixed Assets" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    const collapseBtn = screen.getByRole("button", { name: "Collapse sidebar" });
    fireEvent.click(collapseBtn);
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
  });
});
