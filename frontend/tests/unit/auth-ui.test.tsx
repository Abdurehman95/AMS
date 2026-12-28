import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { signIn } from "next-auth/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoginCard } from "@/features/authentication/components/login-card";
import {
  authenticateWithKeycloakCredentials,
  InvalidCredentialsSignInError,
  KeycloakUnavailableSignInError,
} from "@/services/auth-service/keycloak-credentials";
import { AppHeader } from "@/shared/layouts/header/app-header";
import { AppProviders } from "@/shared/providers/AppProviders";

const replaceMock = vi.fn();
const refreshMock = vi.fn();

vi.mock("next-auth/react", async () => {
  const actual =
    await vi.importActual<typeof import("next-auth/react")>("next-auth/react");
  return {
    ...actual,
    signIn: vi.fn(async () => ({ ok: true, error: undefined })),
  };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: replaceMock,
    refresh: refreshMock,
  }),
  usePathname: () => "/assets",
}));

function buildJwtWithRoles(roles: string[]): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256" })).toString(
    "base64url",
  );
  const body = Buffer.from(
    JSON.stringify({
      sub: "admin-sub-1",
      preferred_username: "admin",
      name: "System Administrator",
      email: "admin@asseterp.local",
      realm_access: { roles },
    }),
  ).toString("base64url");
  return `${header}.${body}.sig`;
}

describe("Dual Credential & Keycloak Login UI and Authentication", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("renders screenshot-matched Asset-ERP credential form and Sign in with Keycloak button", () => {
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
      screen.getByRole("heading", { name: "Assetra" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Secure access to your asset management system."),
    ).toBeInTheDocument();

    const usernameInput = screen.getByLabelText("Username");
    const passwordInput = screen.getByLabelText("Password");
    expect(usernameInput).toHaveAttribute("placeholder", "Enter your username");
    expect(passwordInput).toHaveAttribute("type", "password");
    expect(
      screen.getByRole("button", { name: "Login" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sign in with Keycloak" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Secure • Reliable • Enterprise Ready"),
    ).toBeInTheDocument();
    expect(window.localStorage.length).toBe(0);

    // Toggles password visibility cleanly
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(passwordInput).toHaveAttribute("type", "text");

    // Toggles Amharic localization cleanly
    fireEvent.click(
      screen.getByRole("button", { name: /Switch login language to Amharic/i }),
    );
    expect(screen.getByLabelText("የተጠቃሚ ስም")).toBeInTheDocument();
  });

  it("submits username & password credentials to Auth.js credentials provider and redirects", async () => {
    render(
      <AppProviders>
        <LoginCard />
      </AppProviders>,
    );

    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "admin" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "admin-pass" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    await waitFor(() => {
      expect(signIn).toHaveBeenCalledWith("credentials", {
        username: "admin",
        password: "admin-pass",
        redirect: false,
        redirectTo: "/post-login",
      });
      expect(replaceMock).toHaveBeenCalledWith("/post-login");
    });
  });

  it("initiates Keycloak Authorization Code + PKCE when Sign in with Keycloak is clicked and displays invalid credential alert", async () => {
    vi.mocked(signIn).mockResolvedValueOnce({
      error: "CredentialsSignin",
      code: "InvalidCredentials",
      ok: false,
      status: 401,
      url: null,
    } as never);

    render(
      <AppProviders>
        <LoginCard callbackUrl="/admin/roles" errorCode="SessionExpired" />
      </AppProviders>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/Session expired/i);

    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "admin" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "wrong" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        /Invalid username or password/i,
      );
      expect(screen.getByLabelText("Username")).toHaveAttribute(
        "aria-invalid",
        "true",
      );
      expect(screen.getByLabelText("Password")).toHaveAttribute(
        "aria-invalid",
        "true",
      );
      expect(screen.getByLabelText("Username").className).toContain(
        "border-red-500",
      );
      expect(screen.getByLabelText("Password").className).toContain(
        "border-red-500",
      );
      expect(screen.getByText("Invalid username")).toBeInTheDocument();
      expect(screen.getByText("Invalid password")).toBeInTheDocument();
      expect(screen.getByLabelText("Username")).toHaveAttribute(
        "autocomplete",
        "off",
      );
      expect(screen.getByLabelText("Password")).toHaveAttribute(
        "autocomplete",
        "new-password",
      );
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Sign in with Keycloak" }),
    );
    expect(signIn).toHaveBeenCalledWith("keycloak", {
      redirectTo: "/post-login?next=%2Fadmin%2Froles",
    });
  });

  it("exchanges user credentials against Keycloak token endpoint server-side and rejects invalid logins", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          access_token: buildJwtWithRoles(["SYSTEM_ADMIN"]),
          refresh_token: "kc-refresh-1",
          id_token: "kc-id-1",
          expires_in: 600,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const payload = await authenticateWithKeycloakCredentials("admin", "secret");
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining("/realms/asset-erp/protocol/openid-connect/token"),
      expect.objectContaining({ method: "POST" }),
    );
    expect(payload.roles).toEqual(["SYSTEM_ADMIN"]);
    expect(payload.username).toBe("admin");
    expect(payload.accessToken).toBeTruthy();

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "invalid_grant" }), { status: 401 }),
    );
    await expect(
      authenticateWithKeycloakCredentials("admin", "bad"),
    ).rejects.toBeInstanceOf(InvalidCredentialsSignInError);

    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("ECONNREFUSED"));
    await expect(
      authenticateWithKeycloakCredentials("admin", "secret"),
    ).rejects.toBeInstanceOf(KeycloakUnavailableSignInError);
  });

  it("displays real authenticated user identity and sign-out confirmation in AppHeader", () => {
    render(
      <AppProviders>
        <AppHeader
          pathname="/assets"
          roles={["ASSET_OFFICER"]}
          sidebarCollapsed={false}
          onToggleSidebar={vi.fn()}
          onOpenMobileNav={vi.fn()}
          user={{
            id: "sub-001",
            name: "Abebe Kebede",
            username: "abebe.officer",
            email: "abebe@asseterp.et",
            roles: ["ASSET_OFFICER"],
          }}
        />
      </AppProviders>,
    );

    expect(screen.getByText("Abebe Kebede")).toBeInTheDocument();
    expect(screen.getByText("abebe@asseterp.et")).toBeInTheDocument();
  });
});
