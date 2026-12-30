import { type JWT } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { isSameOriginMutation } from "@/services/auth-service/csrf";
import { hasPermission } from "@/features/authentication/utils/roles";
import { getServerAuthEnv } from "@/services/auth-service/env.server";
import {
  clearAuthSessionCookies,
  forceRefreshServerAccessToken,
  persistRefreshedSessionCookie,
  resolveServerAccessToken,
} from "@/services/auth-service/session";
import { updateOwnKeycloakProfile } from "@/services/keycloak-admin/client";
import type {
  UserEmployeeLink,
  UserProfileCapabilities,
  UserProfileData,
} from "@/services/profile-service/profile.types";
import type { ApplicationRole } from "@/shared/constants/roles";

const FORBIDDEN_PROFILE_KEYS = new Set([
  "id",
  "userid",
  "subjectid",
  "keycloakuserid",
  "username",
  "roles",
  "assignedroles",
  "permissions",
  "enabled",
  "active",
  "status",
  "employeeid",
  "departmentid",
]);

interface OidcUserInfoResponse {
  sub?: string;
  name?: string;
  given_name?: string;
  family_name?: string;
  preferred_username?: string;
  email?: string;
  email_verified?: boolean;
  phone_number?: string;
  picture?: string;
}

interface KeycloakAccountResponse {
  username?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  emailVerified?: boolean;
  attributes?: Record<string, string[]>;
}

interface BackendEmployeeItem {
  id: number;
  employeeCode: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  jobTitle: string | null;
  departmentId: number | null;
  departmentCode: string | null;
  departmentName: string | null;
  keycloakUserId: string | null;
  active: boolean;
}

interface BackendSelfProfileData {
  keycloakUserId?: string;
  username?: string | null;
  email?: string | null;
  fullName?: string | null;
  phone?: string | null;
  hasAvatar?: boolean;
  avatarUpdatedAt?: string | null;
  employee?: BackendEmployeeItem | null;
}

interface BackendMyAccessResponse {
  data?: {
    assignedRoles?: string[];
    permissions?: string[];
  };
}

function splitFullName(fullName?: string | null): {
  firstName: string;
  lastName: string;
} {
  const clean = (fullName ?? "").trim();
  if (!clean) {
    return { firstName: "", lastName: "" };
  }
  const parts = clean.split(/\s+/);
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: "" };
  }
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" "),
  };
}

async function authenticateCaller(request: NextRequest): Promise<
  | { token: JWT; refreshedJwt: JWT | null }
  | { errorResponse: NextResponse }
> {
  const tokenState = await resolveServerAccessToken(request);

  if (tokenState.expired || !tokenState.jwt?.sub || !tokenState.accessToken) {
    const res = NextResponse.json(
      { detail: "Authentication required to access profile." },
      { status: 401 },
    );
    clearAuthSessionCookies(res, request);
    return { errorResponse: res };
  }

  return {
    token: {
      ...tokenState.jwt,
      accessToken: tokenState.accessToken,
    },
    refreshedJwt: tokenState.refreshedJwt,
  };
}

function checkTargetSelfAccess(
  request: NextRequest,
  callerSub: string,
): NextResponse | null {
  for (const paramName of ["userId", "subjectId", "id", "username"]) {
    const requested = request.nextUrl.searchParams.get(paramName)?.trim();
    if (requested && requested !== callerSub) {
      return NextResponse.json(
        { detail: "Users may only access and update their own profile." },
        { status: 403 },
      );
    }
  }
  return null;
}

async function fetchKeycloakUserInfo(
  issuerUrl: string,
  accessToken?: string,
): Promise<OidcUserInfoResponse | null> {
  if (!accessToken) return null;
  try {
    const res = await fetch(`${issuerUrl}/protocol/openid-connect/userinfo`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    return (await res.json()) as OidcUserInfoResponse;
  } catch {
    return null;
  }
}

async function fetchKeycloakAccount(
  keycloakUrl: string,
  realm: string,
  accessToken?: string,
): Promise<{
  account: KeycloakAccountResponse | null;
  writable: boolean;
  reason: string | null;
}> {
  if (!accessToken) {
    return {
      account: null,
      writable: false,
      reason: "Session access token missing for Keycloak self-service account API.",
    };
  }

  try {
    const res = await fetch(
      `${keycloakUrl}/realms/${encodeURIComponent(realm)}/account`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!res.ok) {
      return {
        account: null,
        writable: false,
        reason: `Keycloak Account REST API returned HTTP ${res.status}. Personal profile updates require Keycloak account scope or Account Console access.`,
      };
    }
    const account = (await res.json()) as KeycloakAccountResponse;
    return { account, writable: true, reason: null };
  } catch {
    return {
      account: null,
      writable: false,
      reason: "Keycloak Account REST API is unreachable from the frontend server.",
    };
  }
}

async function fetchSelfBackendProfile(
  apiBaseUrl: string,
  accessToken?: string,
): Promise<{
  phone: string | null;
  hasAvatar: boolean;
  avatarUpdatedAt: string | null;
  employee: UserEmployeeLink | null;
  unauthorized?: boolean;
} | null> {
  if (!accessToken) return null;
  try {
    const res = await fetch(`${apiBaseUrl}/api/v1/employees/me`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (res.status === 401) {
      return {
        phone: null,
        hasAvatar: false,
        avatarUpdatedAt: null,
        employee: null,
        unauthorized: true,
      };
    }
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: BackendSelfProfileData };
    const data = json.data;
    if (!data) return null;
    const emp = data.employee ?? null;
    return {
      phone: data.phone ?? emp?.phone ?? null,
      hasAvatar: Boolean(data.hasAvatar),
      avatarUpdatedAt: data.avatarUpdatedAt ?? null,
      employee: emp
        ? {
            id: emp.id,
            employeeCode: emp.employeeCode,
            fullName: emp.fullName,
            email: emp.email,
            phone: emp.phone,
            jobTitle: emp.jobTitle,
            departmentId: emp.departmentId,
            departmentCode: emp.departmentCode,
            departmentName: emp.departmentName,
            active: emp.active,
          }
        : null,
    };
  } catch {
    return null;
  }
}

async function fetchLinkedEmployee(
  apiBaseUrl: string,
  callerSub: string,
  accessToken?: string,
): Promise<UserEmployeeLink | null> {
  if (!accessToken) return null;

  for (let page = 0; page < 5; page += 1) {
    try {
      const res = await fetch(
        `${apiBaseUrl}/api/v1/employees?page=${page}&size=100`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/json",
          },
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        },
      );
      if (!res.ok) {
        return null;
      }
      const json = (await res.json()) as {
        data?: {
          content?: BackendEmployeeItem[];
          totalPages?: number;
        };
      };
      const items = json.data?.content ?? [];
      const match = items.find((emp) => emp.keycloakUserId === callerSub);
      if (match) {
        return {
          id: match.id,
          employeeCode: match.employeeCode,
          fullName: match.fullName,
          email: match.email,
          phone: match.phone,
          jobTitle: match.jobTitle,
          departmentId: match.departmentId,
          departmentCode: match.departmentCode,
          departmentName: match.departmentName,
          active: match.active,
        };
      }
      const totalPages = json.data?.totalPages ?? 1;
      if (page + 1 >= totalPages) {
        break;
      }
    } catch {
      return null;
    }
  }

  return null;
}

async function fetchMyBackendAccess(
  apiBaseUrl: string,
  accessToken?: string,
): Promise<{ assignedRoles: string[]; permissions: string[] } | null> {
  if (!accessToken) return null;
  try {
    const res = await fetch(`${apiBaseUrl}/api/v1/roles/my-access`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as BackendMyAccessResponse;
    return {
      assignedRoles: json.data?.assignedRoles ?? [],
      permissions: json.data?.permissions ?? [],
    };
  } catch {
    return null;
  }
}

async function buildProfileWithUpstreamStatus(
  token: JWT,
): Promise<{ profile: UserProfileData; unauthorized: boolean }> {
  const env = getServerAuthEnv();
  const callerSub = token.sub ?? "";

  const [userInfo, kcAccountResult, selfBackend, fallbackEmployee, backendAccess] =
    await Promise.all([
      fetchKeycloakUserInfo(env.keycloakIssuerUrl, token.accessToken),
      fetchKeycloakAccount(env.keycloakUrl, env.keycloakRealm, token.accessToken),
      fetchSelfBackendProfile(env.apiBaseUrl, token.accessToken),
      fetchLinkedEmployee(env.apiBaseUrl, callerSub, token.accessToken),
      fetchMyBackendAccess(env.apiBaseUrl, token.accessToken),
    ]);

  const employee = selfBackend?.employee ?? fallbackEmployee;
  const roles = (
    Array.isArray(token.roles) ? token.roles : []
  ) as ApplicationRole[];
  const permissions =
    backendAccess?.permissions ??
    (Array.isArray(token.permissions) ? token.permissions : []);
  const assignedRoles =
    backendAccess?.assignedRoles && backendAccess.assignedRoles.length > 0
      ? backendAccess.assignedRoles
      : Array.isArray(token.assignedRoles) && token.assignedRoles.length > 0
        ? token.assignedRoles
        : roles;

  const canManageEmployee =
    permissions.includes("EMPLOYEE_MANAGE") ||
    hasPermission(roles, "EMPLOYEE_MANAGE");

  const split = splitFullName(
    userInfo?.name ?? token.name ?? employee?.fullName ?? null,
  );
  const firstName =
    kcAccountResult.account?.firstName ??
    userInfo?.given_name ??
    split.firstName;
  const lastName =
    kcAccountResult.account?.lastName ??
    userInfo?.family_name ??
    split.lastName;
  const fullName =
    [firstName, lastName].filter(Boolean).join(" ").trim() ||
    userInfo?.name ||
    token.name ||
    employee?.fullName ||
    token.preferredUsername ||
    "Authenticated User";

  const kcPhone =
    kcAccountResult.account?.attributes?.phoneNumber?.[0] ??
    kcAccountResult.account?.attributes?.phone?.[0] ??
    userInfo?.phone_number ??
    null;

  const hasAvatar = Boolean(selfBackend?.hasAvatar);
  const avatarVersion = selfBackend?.avatarUpdatedAt
    ? Date.parse(selfBackend.avatarUpdatedAt) || Date.now()
    : null;
  const picture = hasAvatar
    ? `/api/profile/avatar${avatarVersion ? `?v=${avatarVersion}` : ""}`
    : (userInfo?.picture ?? null);

  const accountStatus: UserProfileData["accountStatus"] =
    employee !== null
      ? employee.active
        ? "ACTIVE"
        : "INACTIVE"
      : kcAccountResult.account !== null || userInfo !== null
        ? "ACTIVE"
        : "UNKNOWN";

  const capabilities: UserProfileCapabilities = {
    canUpdateKeycloakPersonalInfo: kcAccountResult.writable,
    canUpdateEmployeeDirectory: true,
    canManageEmployeeId: Boolean(!employee || canManageEmployee),
    keycloakAccountReason: kcAccountResult.reason,
    employeeUpdateReason: null,
  };

  const keycloakAccountUrl = `${env.keycloakUrl}/realms/${encodeURIComponent(env.keycloakRealm)}/account`;

  return {
    unauthorized: Boolean(selfBackend?.unauthorized) || accountStatus === "UNKNOWN",
    profile: {
      id: callerSub,
      username:
        kcAccountResult.account?.username ??
        userInfo?.preferred_username ??
        token.preferredUsername ??
        null,
      firstName,
      lastName,
      fullName,
      email:
        kcAccountResult.account?.email ??
        userInfo?.email ??
        token.email ??
        employee?.email ??
        null,
      emailVerified:
        kcAccountResult.account?.emailVerified ?? userInfo?.email_verified ?? null,
      phone: selfBackend?.phone ?? employee?.phone ?? kcPhone,
      picture,
      hasAvatar,
      accountStatus,
      roles,
      assignedRoles,
      permissions,
      employee,
      keycloakAccountUrl,
      keycloakPasswordUrl: `${keycloakAccountUrl}/#/account-security/signing-in`,
      capabilities,
    },
  };
}

export async function buildProfileDataForToken(
  token: JWT,
): Promise<UserProfileData> {
  const { profile } = await buildProfileWithUpstreamStatus(token);
  return profile;
}

export async function GET(request: NextRequest) {
  const authResult = await authenticateCaller(request);
  if ("errorResponse" in authResult) {
    return authResult.errorResponse;
  }

  const forbidden = checkTargetSelfAccess(request, authResult.token.sub ?? "");
  if (forbidden) {
    return forbidden;
  }

  let activeToken = authResult.token;
  let latestJwt = authResult.refreshedJwt;
  let result = await buildProfileWithUpstreamStatus(activeToken);

  // If any downstream service rejected the cached token (e.g. 401 before expiry buffer),
  // force one refresh and retry profile resolution cleanly.
  if (result.unauthorized) {
    const renewed = await forceRefreshServerAccessToken(request);
    if (renewed.accessToken && renewed.jwt && !renewed.expired) {
      activeToken = {
        ...renewed.jwt,
        accessToken: renewed.accessToken,
      };
      latestJwt = renewed.refreshedJwt;
      result = await buildProfileWithUpstreamStatus(activeToken);
    }
  }

  const res = NextResponse.json({ profile: result.profile });
  if (latestJwt) {
    await persistRefreshedSessionCookie(res, latestJwt, request);
  }
  return res;
}

export async function PATCH(request: NextRequest) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json(
      { detail: "Cross-origin state-changing request was blocked." },
      { status: 403 },
    );
  }
  const authResult = await authenticateCaller(request);
  if ("errorResponse" in authResult) {
    return authResult.errorResponse;
  }

  const forbiddenQuery = checkTargetSelfAccess(
    request,
    authResult.token.sub ?? "",
  );
  if (forbiddenQuery) {
    return forbiddenQuery;
  }

  let body: Record<string, unknown>;
  try {
    const raw = await request.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return NextResponse.json(
        { detail: "JSON object payload is required." },
        { status: 400 },
      );
    }
    body = raw as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { detail: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  for (const key of Object.keys(body)) {
    if (FORBIDDEN_PROFILE_KEYS.has(key.toLowerCase())) {
      return NextResponse.json(
        {
          detail:
            "Users cannot modify roles, permissions, account status, username, or another user's profile.",
        },
        { status: 403 },
      );
    }
  }

  const firstName =
    typeof body.firstName === "string" ? body.firstName.trim() : "";
  const lastName =
    typeof body.lastName === "string" ? body.lastName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : undefined;
  if (body.employeeCode !== undefined) {
    return NextResponse.json(
      { detail: "Employee ID is system-generated and cannot be modified." },
      { status: 400 },
    );
  }

  if (!firstName || !lastName) {
    return NextResponse.json(
      { detail: "First name and last name are required." },
      { status: 400 },
    );
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { detail: "A valid email address is required." },
      { status: 400 },
    );
  }
  if (phone && phone.length > 40) {
    return NextResponse.json(
      { detail: "Phone number must be 40 characters or fewer." },
      { status: 400 },
    );
  }

  const env = getServerAuthEnv();
  let token = authResult.token;
  let latestJwt = authResult.refreshedJwt;
  if (!token.accessToken) {
    return NextResponse.json(
      { detail: "Session access token missing; please sign in again." },
      { status: 401 },
    );
  }

  const currentProfile = await buildProfileDataForToken(token);
  const updatedSources: string[] = [];
  const notes: string[] = [];

  // Update Keycloak Account via caller's OWN Bearer token (never admin escalation)
  const accountUrl = `${env.keycloakUrl}/realms/${encodeURIComponent(env.keycloakRealm)}/account`;
  const postKeycloakAccount = (bearer: string) =>
    fetch(accountUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${bearer}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        username: currentProfile.username ?? undefined,
        firstName,
        lastName,
        email,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    }).catch(() => null);

  let accountRes = await postKeycloakAccount(token.accessToken);
  if (accountRes?.status === 401) {
    const renewed = await forceRefreshServerAccessToken(request);
    if (renewed.accessToken && renewed.jwt && !renewed.expired) {
      token = {
        ...renewed.jwt,
        accessToken: renewed.accessToken,
      };
      latestJwt = renewed.refreshedJwt;
      accountRes = await postKeycloakAccount(renewed.accessToken);
    }
  }

  if (!accountRes) {
    return NextResponse.json(
      { detail: "Unable to reach Keycloak Account service." },
      { status: 502 },
    );
  }

  if (!accountRes.ok) {
    if (accountRes.status === 403 && token.sub) {
      try {
        await updateOwnKeycloakProfile(token.sub, {
          firstName,
          lastName,
          email,
        });
        updatedSources.push("Keycloak Account");
      } catch {
        notes.push(
          "Keycloak account attributes were not updated (missing Keycloak manage-account scope); Employee Directory profile was updated.",
        );
      }
    } else {
      let detail = `Keycloak Account update returned HTTP ${accountRes.status}.`;
      try {
        const errJson = (await accountRes.json()) as {
          errorMessage?: string;
          error?: string;
        };
        detail = errJson.errorMessage || errJson.error || detail;
      } catch {
        // Ignore parse failures
      }
      const failRes = NextResponse.json(
        { detail },
        {
          status:
            accountRes.status >= 400 && accountRes.status < 500
              ? accountRes.status
              : 502,
        },
      );
      if (accountRes.status === 401) {
        clearAuthSessionCookies(failRes, request);
      }
      return failRes;
    }
  } else {
    updatedSources.push("Keycloak Account");
  }

  // Persist self-service phone, name/email, and optional employeeCode on caller's own asset-service profile
  const fullName = `${firstName} ${lastName}`.trim();
  const patchSelfBackend = (bearer: string) =>
    fetch(`${env.apiBaseUrl}/api/v1/employees/me`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${bearer}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        fullName,
        email,
        phone: phone !== undefined ? phone : currentProfile.phone ?? "",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    }).catch(() => null);

  let selfRes = await patchSelfBackend(token.accessToken ?? "");
  if (selfRes?.status === 401) {
    const renewed = await forceRefreshServerAccessToken(request);
    if (renewed.accessToken && renewed.jwt && !renewed.expired) {
      token = {
        ...renewed.jwt,
        accessToken: renewed.accessToken,
      };
      latestJwt = renewed.refreshedJwt;
      selfRes = await patchSelfBackend(renewed.accessToken);
    }
  }

  if (selfRes?.ok) {
    updatedSources.push("Employee Directory");
  } else if (selfRes && selfRes.status >= 400 && selfRes.status < 500 && selfRes.status !== 404) {
    let detail = `Employee profile update failed (HTTP ${selfRes.status}).`;
    try {
      const errJson = (await selfRes.json()) as { message?: string; detail?: string };
      detail = errJson.message || errJson.detail || detail;
    } catch {
      // Ignore parse errors
    }
    const errRes = NextResponse.json({ detail }, { status: selfRes.status });
    if (selfRes.status === 401) {
      clearAuthSessionCookies(errRes, request);
    } else if (latestJwt) {
      await persistRefreshedSessionCookie(errRes, latestJwt);
    }
    return errRes;
  } else {
    notes.push(
      "Keycloak profile updated, but the backend self-service profile endpoint was unavailable.",
    );
  }

  const refreshedProfile = await buildProfileDataForToken(token);
  const okRes = NextResponse.json({
    profile: refreshedProfile,
    updatedSources,
    notes,
  });
  if (latestJwt) {
    await persistRefreshedSessionCookie(okRes, latestJwt);
  }
  return okRes;
}

