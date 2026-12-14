import { fireEvent, render, screen } from "@testing-library/react";
import { signIn } from "next-auth/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoginCard } from "@/features/authentication/components/login-card";
import { AppHeader } from "@/shared/layouts/header/app-header";
import { AppProviders } from "@/shared/providers/AppProviders";

vi.mock("next-auth/react", async () => {
  const actual =
    await vi.importActual<typeof import("next-auth/react")>("next-auth/react");
  return {
    ...actual,
    signIn: vi.fn(async () => undefined),
  };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
  usePathname: () => "/assets",
}));

describe("P2 authentication UI, diagonal login layout, and user menu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("renders screenshot-matched login canvas without local password inputs", () => {
    render(
      <AppProviders>
        <LoginCard
          realm="asset-erp"
          clientId="asset-erp-web"
          issuer="http://localhost:8180/realms/asset-erp"
        />
      </AppProviders>,
    );

    expect(
      screen.getByRole("heading", { name: "Login to Asset-ERP" }),
    ).toBeInTheDocument();
    expect(screen.getByText("asset-erp")).toBeInTheDocument();
    expect(screen.getByText("Ethiopia")).toBeInTheDocument();

    // Must not collect Keycloak passwords locally
    expect(document.querySelector('input[type="password"]')).toBeNull();
    expect(window.localStorage.length).toBe(0);

    // Toggles Amharic localization
    fireEvent.click(
      screen.getByRole("button", { name: /Switch login language to Amharic/i }),
    );
    expect(
      screen.getByRole("heading", { name: "ወደ Asset-ERP ይግቡ" }),
    ).toBeInTheDocument();

    // Toggles OIDC configuration details disclosure
    fireEvent.click(
      screen.getByRole("button", {
        name: "Toggle Keycloak OIDC endpoint details",
      }),
    );
    expect(screen.getByText(/Client: asset-erp-web/i)).toBeInTheDocument();
  });

  it("initiates Keycloak Authorization Code + PKCE signIn and surfaces session errors", () => {
    render(
      <AppProviders>
        <LoginCard
          realm="asset-erp"
          clientId="asset-erp-web"
          issuer="http://localhost:8180/realms/asset-erp"
          callbackUrl="/assets"
          errorCode="SessionExpired"
        />
      </AppProviders>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/Session expired/i);
    fireEvent.click(screen.getByRole("button", { name: "LOGIN" }));
    expect(signIn).toHaveBeenCalledWith("keycloak", {
      redirectTo: "/post-login?next=%2Fassets",
    });
  });

  it("displays real authenticated user identity and sign-out confirmation in AppHeader", () => {
    render(
      <AppProviders>
        <AppHeader
          pathname="/assets"
          sidebarCollapsed={false}
          onToggleSidebar={vi.fn()}
          onOpenMobileNav={vi.fn()}
          user={{
            id: "sub-001",
            name: "Abebe Kebede",
            username: "abebe.officer",
            email: "abebe@asseterp.et",
            roles: ["ASSET_OFFICER", "AUDITOR"],
          }}
          roles={["ASSET_OFFICER", "AUDITOR"]}
        />
      </AppProviders>,
    );

    expect(screen.getByText("Abebe Kebede")).toBeInTheDocument();
    expect(screen.getByText("abebe@asseterp.et")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Account menu" }));
    expect(screen.getByText("@abebe.officer")).toBeInTheDocument();
    expect(screen.getAllByText("Fixed Asset Officer").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("Auditor").length).toBeGreaterThanOrEqual(2);
    expect(
      screen.getByRole("menuitem", { name: "Fixed Asset Officer" }),
    ).toHaveAttribute("href", "/assets");

    fireEvent.click(screen.getByRole("button", { name: "Sign Out" }));
    expect(
      screen.getByRole("heading", { name: "Sign out of Asset-ERP?" }),
    ).toBeInTheDocument();
  });
});
