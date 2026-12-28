import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { LandingStatistics } from "@/components/landing/landing-statistics";

describe("LandingStatistics", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders exactly three formatted live statistics from backend", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          totalRegisteredAssets: 1250,
          completedMaintenanceCases: 340,
          pendingRequests: 18,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(<LandingStatistics />);

    expect(screen.getByText("Total Registered Assets")).toBeInTheDocument();
    expect(screen.getByText("Maintenance Cases")).toBeInTheDocument();
    expect(screen.getByText("Pending Requests")).toBeInTheDocument();

    await waitFor(
      () => {
        expect(screen.getByText("1,250+")).toBeInTheDocument();
      },
      { timeout: 4500 },
    );
    expect(screen.getByText("340+")).toBeInTheDocument();
    expect(screen.getByText("18+")).toBeInTheDocument();
  });

  it("shows honest unavailable fallback without fabricating numbers on failure", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "unavailable" }), { status: 503 }),
    );

    render(<LandingStatistics />);

    await waitFor(() => {
      expect(screen.getAllByText("—")).toHaveLength(3);
    });
  });
});

