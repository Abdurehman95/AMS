import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HomePage from "@/app/page";
import { AppProviders } from "@/shared/providers/AppProviders";

describe("HomePage", () => {
  it("renders Asset-ERP title and links for all 7 role placeholders", () => {
    render(
      <AppProviders>
        <HomePage />
      </AppProviders>,
    );

    expect(
      screen.getByRole("heading", {
        name: /Asset-ERP — Fixed Asset & Workshop Management/i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: /System Administrator/i }),
    ).toHaveAttribute("href", "/admin");
    expect(
      screen.getByRole("link", { name: /Fixed Asset Officer/i }),
    ).toHaveAttribute("href", "/assets");
    expect(screen.getByRole("link", { name: /Auditor/i })).toHaveAttribute(
      "href",
      "/auditor",
    );
  });
});
