import { NextRequest } from "next/server";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getProfileRoute, PATCH as patchProfileRoute } from "@/app/api/profile/route";
import { POST as changePasswordRoute } from "@/app/api/profile/change-password/route";
import { POST as uploadAvatarRoute } from "@/app/api/profile/avatar/route";
import * as authHook from "@/features/authentication/hooks/use-auth";
import * as sessionService from "@/services/auth-service/session";
import * as keycloakCredentials from "@/services/auth-service/keycloak-credentials";
import * as keycloakAdmin from "@/services/keycloak-admin/client";
import { canAccessRoute } from "@/features/authentication/utils/roles";
import { UserProfileWorkspace } from "@/features/profile/components/user-profile-workspace";
import { profileServiceClient } from "@/services/profile-service/client";
import type { UserProfileData } from "@/services/profile-service/profile.types";
import { getRouteBreadcrumbLabel } from "@/shared/constants/navigation";
import { APPLICATION_ROLES } from "@/shared/constants/roles";
import { AppProviders } from "@/shared/providers/AppProviders";
import * as nextAuthJwt from "next-auth/jwt";

vi.mock("next-auth/jwt", async () => {
  const actual = await vi.importActual<typeof import("next-auth/jwt")>(
    "next-auth/jwt",
  );
  return {
    ...actual,
    getToken: vi.fn(),
  };
});

function buildSampleProfile(overrides: Partial<UserProfileData> = {}): UserProfileData {
  return {
    id: "sub-cust-1",
    username: "custodian1",
    firstName: "Amina",
    lastName: "Bekele",
    fullName: "Amina Bekele",
    email: "amina@asseterp.local",
    emailVerified: true,
    phone: "+251911223344",
    picture: null,
    accountStatus: "ACTIVE",
    roles: ["DEPARTMENT_CUSTODIAN"],
    assignedRoles: ["DEPARTMENT_CUSTODIAN"],
    permissions: ["ASSET_READ", "CUSTODY_CONFIRM"],
    employee: {
      id: 12,
      employeeCode: "EMP-012",
      fullName: "Amina Bekele",
      email: "amina@asseterp.local",
      phone: "+251911223344",
      jobTitle: "Department Store Keeper",
      departmentId: 3,
      departmentCode: "FIN",
      departmentName: "Finance",
      active: true,
    },
    keycloakAccountUrl: "http://localhost:8180/realms/asset-erp/account",
    keycloakPasswordUrl:
      "http://localhost:8180/realms/asset-erp/account/#/security/signingin",
    capabilities: {
      canUpdateKeycloakPersonalInfo: true,
      canUpdateEmployeeDirectory: true,
      canManageEmployeeId: true,
      keycloakAccountReason: null,
      employeeUpdateReason: null,
    },
    ...overrides,
  };
}

describe("Shared User Profile (/profile) & /api/profile security", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(nextAuthJwt.getToken).mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("enforces actor access across all seven workspace profile routes and blocks zero-role sessions", () => {
    for (const role of APPLICATION_ROLES) {
      expect(canAccessRoute([role], "/profile")).toBe(true);
    }
    expect(canAccessRoute([], "/profile")).toBe(false);

    expect(canAccessRoute(["SYSTEM_ADMIN"], "/admin/profile")).toBe(true);
    expect(canAccessRoute(["DEPARTMENT_CUSTODIAN"], "/admin/profile")).toBe(false);

    expect(canAccessRoute(["STORE_OFFICER"], "/store/profile")).toBe(true);
    expect(canAccessRoute(["WORKSHOP_TECHNICIAN"], "/store/profile")).toBe(false);

    expect(canAccessRoute(["ASSET_OFFICER"], "/assets/profile")).toBe(true);
    expect(canAccessRoute(["AUDITOR"], "/assets/profile")).toBe(false);

    expect(canAccessRoute(["DEPARTMENT_CUSTODIAN"], "/custodian/profile")).toBe(true);
    expect(canAccessRoute(["STORE_OFFICER"], "/custodian/profile")).toBe(false);

    expect(canAccessRoute(["WORKSHOP_TECHNICIAN"], "/maintenance/profile")).toBe(true);
    expect(canAccessRoute(["DEPARTMENT_CUSTODIAN"], "/maintenance/profile")).toBe(false);

    expect(canAccessRoute(["AUTHORIZED_MANAGER"], "/manager/profile")).toBe(true);
    expect(canAccessRoute(["WORKSHOP_TECHNICIAN"], "/manager/profile")).toBe(false);

    expect(canAccessRoute(["AUDITOR"], "/auditor/profile")).toBe(true);
    expect(canAccessRoute(["STORE_OFFICER"], "/auditor/profile")).toBe(false);

    expect(getRouteBreadcrumbLabel("/assets/profile")).toBe(
      "IT Asset Management / My Profile",
    );
    expect(getRouteBreadcrumbLabel("/custodian/profile")).toBe(
      "Department Custodian / My Profile",
    );
  });

  it("rejects unauthenticated requests, cross-user profile lookups, and privilege escalation fields", async () => {
    vi.mocked(nextAuthJwt.getToken).mockResolvedValue(null);
    const unauthRes = await getProfileRoute(
      new NextRequest("http://localhost:3000/api/profile"),
    );
    expect(unauthRes.status).toBe(401);

    vi.mocked(nextAuthJwt.getToken).mockResolvedValue({
      sub: "sub-self-1",
      preferredUsername: "store1",
      roles: ["STORE_OFFICER"],
      accessToken: "bearer-token",
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
    } as never);

    const crossUserRes = await getProfileRoute(
      new NextRequest("http://localhost:3000/api/profile?userId=sub-other-9"),
    );
    expect(crossUserRes.status).toBe(403);

    const escalateRes = await patchProfileRoute(
      new NextRequest("http://localhost:3000/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          firstName: "Store",
          lastName: "Officer",
          email: "store@asseterp.local",
          roles: ["SYSTEM_ADMIN"],
        }),
      }),
    );
    expect(escalateRes.status).toBe(403);
  });

  it("loads caller-scoped profile data and updates permitted Keycloak details via caller token", async () => {
    vi.mocked(nextAuthJwt.getToken).mockResolvedValue({
      sub: "sub-cust-1",
      preferredUsername: "custodian1",
      name: "Amina Bekele",
      email: "amina@asseterp.local",
      roles: ["DEPARTMENT_CUSTODIAN"],
      accessToken: "user-bearer-token",
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
    } as never);

    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/protocol/openid-connect/userinfo")) {
        return new Response(
          JSON.stringify({
            sub: "sub-cust-1",
            preferred_username: "custodian1",
            name: "Amina Bekele",
            given_name: "Amina",
            family_name: "Bekele",
            email: "amina@asseterp.local",
            email_verified: true,
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/realms/asset-erp/account") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as {
          firstName: string;
          lastName: string;
          email: string;
        };
        expect(body.firstName).toBe("AminaUpdated");
        expect((init.headers as Record<string, string>).Authorization).toBe(
          "Bearer user-bearer-token",
        );
        return new Response(null, { status: 204 });
      }
      if (url.endsWith("/realms/asset-erp/account")) {
        return new Response(
          JSON.stringify({
            username: "custodian1",
            firstName: "Amina",
            lastName: "Bekele",
            email: "amina@asseterp.local",
            emailVerified: true,
          }),
          { status: 200 },
        );
      }
      if (url.includes("/api/v1/employees/me")) {
        if (init?.method === "PATCH") {
          const patchBody = JSON.parse(String(init.body)) as {
            phone?: string;
            employeeCode?: string;
          };
          expect(patchBody.phone).toBe("+251911223344");
          return new Response(
            JSON.stringify({
              data: {
                keycloakUserId: "sub-cust-1",
                username: "custodian1",
                email: "amina.updated@asseterp.local",
                fullName: "AminaUpdated Bekele",
                phone: "+251911223344",
                hasAvatar: false,
                avatarUpdatedAt: null,
                employee: {
                  id: 12,
                  employeeCode: patchBody.employeeCode ?? "EMP-012",
                  fullName: "AminaUpdated Bekele",
                  email: "amina.updated@asseterp.local",
                  phone: "+251911223344",
                  jobTitle: "Department Store Keeper",
                  departmentId: 3,
                  departmentCode: "FIN",
                  departmentName: "Finance",
                  keycloakUserId: "sub-cust-1",
                  active: true,
                },
              },
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            data: {
              keycloakUserId: "sub-cust-1",
              username: "custodian1",
              email: "amina@asseterp.local",
              fullName: "Amina Bekele",
              phone: "+251911223344",
              hasAvatar: false,
              avatarUpdatedAt: null,
              employee: {
                id: 12,
                employeeCode: "EMP-012",
                fullName: "Amina Bekele",
                email: "amina@asseterp.local",
                phone: "+251911223344",
                jobTitle: "Department Store Keeper",
                departmentId: 3,
                departmentCode: "FIN",
                departmentName: "Finance",
                keycloakUserId: "sub-cust-1",
                active: true,
              },
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes("/api/v1/employees")) {
        return new Response(
          JSON.stringify({
            data: {
              content: [
                {
                  id: 12,
                  employeeCode: "EMP-012",
                  fullName: "Amina Bekele",
                  email: "amina@asseterp.local",
                  phone: "+251911223344",
                  jobTitle: "Department Store Keeper",
                  departmentId: 3,
                  departmentCode: "FIN",
                  departmentName: "Finance",
                  keycloakUserId: "sub-cust-1",
                  active: true,
                },
              ],
              totalPages: 1,
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes("/api/v1/roles/my-access")) {
        return new Response(
          JSON.stringify({
            data: {
              assignedRoles: ["DEPARTMENT_CUSTODIAN"],
              permissions: ["ASSET_READ", "CUSTODY_CONFIRM"],
            },
          }),
          { status: 200 },
        );
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const getRes = await getProfileRoute(
      new NextRequest("http://localhost:3000/api/profile"),
    );
    expect(getRes.status).toBe(200);
    const getBody = (await getRes.json()) as { profile: UserProfileData };
    expect(getBody.profile.id).toBe("sub-cust-1");
    expect(getBody.profile.employee?.employeeCode).toBe("EMP-012");
    expect(getBody.profile.employee?.departmentCode).toBe("FIN");
    expect(getBody.profile.roles).toEqual(["DEPARTMENT_CUSTODIAN"]);

    const patchRes = await patchProfileRoute(
      new NextRequest("http://localhost:3000/api/profile", {
        method: "PATCH",
        headers: { origin: "http://localhost:3000" },
        body: JSON.stringify({
          firstName: "AminaUpdated",
          lastName: "Bekele",
          email: "amina.updated@asseterp.local",
        }),
      }),
    );
    expect(patchRes.status).toBe(200);
    const patchBody = (await patchRes.json()) as { updatedSources: string[] };
    expect(patchBody.updatedSources).toContain("Keycloak Account");
  });

  it("renders profile identity, employee fields, Keycloak password link, and saves personal updates", async () => {
    const refreshSessionMock = vi.fn(async () => null);
    vi.spyOn(authHook, "useAuth").mockReturnValue({
      user: {
        id: "sub-cust-1",
        name: "Amina Bekele",
        username: "custodian1",
        email: "amina@asseterp.local",
        roles: ["DEPARTMENT_CUSTODIAN"],
      },
      roles: ["DEPARTMENT_CUSTODIAN"],
      status: "authenticated",
      isAuthenticated: true,
      isLoading: false,
      isSessionExpired: false,
      refreshSession: refreshSessionMock,
      defaultDashboardRoute: "/custodian",
    });

    vi.spyOn(profileServiceClient, "getMyProfile").mockResolvedValue(
      buildSampleProfile(),
    );
    const updateSpy = vi
      .spyOn(profileServiceClient, "updateMyProfile")
      .mockResolvedValue({
        profile: buildSampleProfile({
          firstName: "Amina",
          lastName: "Tesfaye",
          fullName: "Amina Tesfaye",
        }),
        updatedSources: ["Keycloak Account"],
        notes: [],
      });

    render(
      <AppProviders>
        <UserProfileWorkspace />
      </AppProviders>,
    );

    expect((await screen.findAllByText("EMP-012")).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Finance").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Department Store Keeper").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Personal Information")).toBeInTheDocument();
    expect(screen.getByText("Employment Information")).toBeInTheDocument();
    expect(screen.getByText("Account Security")).toBeInTheDocument();
    expect(screen.getByText("Preferences")).toBeInTheDocument();

    // Opening in-app Edit Profile Picture dialog
    fireEvent.click(screen.getAllByRole("button", { name: "Edit Profile Picture" })[0]);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    // Opening in-app Change Password dialog
    fireEvent.click(screen.getByRole("button", { name: /Change Password/i }));
    expect(await screen.findByLabelText(/Current Password/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    fireEvent.click(screen.getByRole("button", { name: /^Edit$/i }));
    fireEvent.change(screen.getByLabelText(/Last Name/i), {
      target: { value: "Tesfaye" },
    });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), {
      target: { value: "+251922334455" },
    });
    expect(screen.getByLabelText(/Employee ID/i)).toBeDisabled();
    expect(screen.getByLabelText(/Employee ID/i)).toHaveAttribute("readonly");
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith({
        firstName: "Amina",
        lastName: "Tesfaye",
        email: "amina@asseterp.local",
        phone: "+251922334455",
      });
    });
    expect(refreshSessionMock).toHaveBeenCalled();
  });

  it("verifies current password before updating own Keycloak password and forwards self-only avatar uploads", async () => {
    vi.mocked(nextAuthJwt.getToken).mockResolvedValue({
      sub: "sub-self-7",
      preferredUsername: "officer7",
      roles: ["ASSET_OFFICER"],
      accessToken: "bearer-7",
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
    } as never);

    vi.spyOn(
      keycloakCredentials,
      "authenticateWithKeycloakCredentials",
    ).mockRejectedValueOnce(new keycloakCredentials.InvalidCredentialsSignInError());

    const wrongRes = await changePasswordRoute(
      new NextRequest("http://localhost:3000/api/profile/change-password", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
        body: JSON.stringify({
          currentPassword: "wrong",
          newPassword: "NewStrongPassword1!",
        }),
      }),
    );
    expect(wrongRes.status).toBe(400);

    vi.spyOn(
      keycloakCredentials,
      "authenticateWithKeycloakCredentials",
    ).mockResolvedValueOnce({
      id: "sub-self-7",
      name: "Officer 7",
      username: "officer7",
      email: "officer7@asseterp.local",
      roles: ["ASSET_OFFICER"],
      assignedRoles: ["ASSET_OFFICER"],
      accessToken: "bearer-7",
      expiresAt: 9999999999,
    });
    const resetSpy = vi
      .spyOn(keycloakAdmin, "updateOwnKeycloakPassword")
      .mockResolvedValueOnce();
    vi.spyOn(keycloakAdmin, "logoutKeycloakUserSessions").mockResolvedValueOnce();

    const okRes = await changePasswordRoute(
      new NextRequest("http://localhost:3000/api/profile/change-password", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
        body: JSON.stringify({
          currentPassword: "OldPassword1!",
          newPassword: "NewStrongPassword1!",
        }),
      }),
    );
    expect(okRes.status).toBe(200);
    expect(resetSpy).toHaveBeenCalledWith("sub-self-7", "NewStrongPassword1!");

    const badTypeForm = new FormData();
    badTypeForm.append("file", new File(["hello"], "doc.txt", { type: "text/plain" }));
    const badAvatarRes = await uploadAvatarRoute(
      new NextRequest("http://localhost:3000/api/profile/avatar", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
        body: badTypeForm,
      }),
    );
    expect(badAvatarRes.status).toBe(400);
  });

  it("refreshes stale access token on 401 and retries avatar multipart upload cleanly", async () => {
    vi.mocked(nextAuthJwt.getToken).mockResolvedValue({
      sub: "sub-img-1",
      preferredUsername: "imguser",
      name: "Image User",
      email: "img@asseterp.local",
      roles: ["ASSET_OFFICER"],
      accessToken: "stale-access-token",
      refreshToken: "valid-refresh-token",
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
    } as never);

    vi.spyOn(sessionService, "forceRefreshServerAccessToken").mockResolvedValue({
      accessToken: "fresh-access-token",
      jwt: {
        sub: "sub-img-1",
        preferredUsername: "imguser",
        name: "Image User",
        email: "img@asseterp.local",
        roles: ["ASSET_OFFICER"],
        accessToken: "fresh-access-token",
        refreshToken: "rotated-refresh-token",
        expiresAt: Math.floor(Date.now() / 1000) + 300,
      } as never,
      refreshedJwt: {
        sub: "sub-img-1",
        preferredUsername: "imguser",
        name: "Image User",
        email: "img@asseterp.local",
        roles: ["ASSET_OFFICER"],
        accessToken: "fresh-access-token",
        refreshToken: "rotated-refresh-token",
        expiresAt: Math.floor(Date.now() / 1000) + 300,
      } as never,
      expired: false,
    });
    vi.spyOn(sessionService, "persistRefreshedSessionCookie").mockResolvedValue(undefined);

    const fetchMock = vi.fn(async (_input: string | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      const authHeader = headers.get("Authorization");
      if (authHeader === "Bearer stale-access-token") {
        return new Response(
          JSON.stringify({ detail: "Authentication is required to access this resource." }),
          { status: 401 },
        );
      }
      expect(authHeader).toBe("Bearer fresh-access-token");
      return new Response(
        JSON.stringify({
          data: {
            keycloakUserId: "sub-img-1",
            username: "imguser",
            email: "img@asseterp.local",
            fullName: "Image User",
            phone: null,
            hasAvatar: true,
            avatarUpdatedAt: "2026-12-18T12:00:00Z",
            employee: null,
          },
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const validForm = new FormData();
    validForm.append(
      "file",
      new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], "avatar.png", {
        type: "image/png",
      }),
    );
    const res = await uploadAvatarRoute(
      new NextRequest("http://localhost:3000/api/profile/avatar", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
        body: validForm,
      }),
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as { profile: UserProfileData };
    expect(body.profile.hasAvatar).toBe(true);
    expect(body.profile.picture).toContain("/api/profile/avatar?v=");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

