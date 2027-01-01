import type { JWT } from "next-auth/jwt";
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
import type { UserProfileData } from "@/services/profile-service/profile.types";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/bmp",
  "image/avif",
  "image/heic",
]);

function normalizeAvatarMimeType(rawType: string): string {
  const clean = rawType.trim().toLowerCase();
  if (clean === "image/jpg" || clean === "image/pjpeg") {
    return "image/jpeg";
  }
  return clean;
}

function isAllowedImageExtension(fileName?: string): boolean {
  if (!fileName) return false;
  return /\.(png|jpe?g|webp|gif|bmp|avif|heic)$/i.test(fileName.trim());
}

interface BackendSelfProfilePayload {
  keycloakUserId?: string;
  username?: string | null;
  email?: string | null;
  fullName?: string | null;
  phone?: string | null;
  hasAvatar?: boolean;
  avatarUpdatedAt?: string | null;
  employee?: UserProfileData["employee"];
}

function buildUpdatedProfileFromBackend(
  token: JWT,
  backend: BackendSelfProfilePayload | null,
  hasAvatarFallback: boolean,
): UserProfileData {
  const env = getServerAuthEnv();
  const keycloakAccountUrl = `${env.keycloakUrl}/realms/${encodeURIComponent(env.keycloakRealm)}/account`;
  const roles = Array.isArray(token.roles) ? token.roles : [];
  const permissions = Array.isArray(token.permissions) ? token.permissions : [];
  const assignedRoles =
    Array.isArray(token.assignedRoles) && token.assignedRoles.length > 0
      ? token.assignedRoles
      : roles;
  const employee = backend?.employee ?? null;
  const hasAvatar = backend?.hasAvatar ?? hasAvatarFallback;
  const avatarVersion = backend?.avatarUpdatedAt
    ? Date.parse(backend.avatarUpdatedAt) || Date.now()
    : Date.now();
  const fullName =
    backend?.fullName ?? token.name ?? token.preferredUsername ?? "Authenticated User";
  const parts = fullName.trim().split(/\s+/);
  const firstName = parts[0] ?? "";
  const lastName = parts.slice(1).join(" ");

  return {
    id: token.sub ?? "",
    username: backend?.username ?? token.preferredUsername ?? null,
    firstName,
    lastName,
    fullName,
    email: backend?.email ?? token.email ?? employee?.email ?? null,
    emailVerified: null,
    phone: backend?.phone ?? employee?.phone ?? null,
    picture: hasAvatar ? `/api/profile/avatar?v=${avatarVersion}` : null,
    hasAvatar,
    accountStatus: employee ? (employee.active ? "ACTIVE" : "INACTIVE") : "ACTIVE",
    roles,
    assignedRoles,
    permissions,
    employee,
    keycloakAccountUrl,
    keycloakPasswordUrl: `${keycloakAccountUrl}/#/account-security/signing-in`,
    capabilities: {
      canUpdateKeycloakPersonalInfo: true,
      canUpdateEmployeeDirectory: true,
      canManageEmployeeId: Boolean(
        !employee ||
          permissions.includes("EMPLOYEE_MANAGE") ||
          hasPermission(roles, "EMPLOYEE_MANAGE"),
      ),
      keycloakAccountReason: null,
      employeeUpdateReason: null,
    },
  };
}

export async function GET(request: NextRequest) {
  const tokenState = await resolveServerAccessToken(request);
  if (tokenState.expired || !tokenState.accessToken || !tokenState.jwt?.sub) {
    const res = NextResponse.json(
      { detail: "Your session has expired. Please sign in again." },
      { status: 401 },
    );
    clearAuthSessionCookies(res, request);
    return res;
  }

  const env = getServerAuthEnv();
  const targetUrl = `${env.apiBaseUrl}/api/v1/employees/me/avatar`;
  let latestJwt = tokenState.refreshedJwt;

  try {
    let upstream = await fetch(targetUrl, {
      headers: {
        Authorization: `Bearer ${tokenState.accessToken}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (upstream.status === 401) {
      const renewed = await forceRefreshServerAccessToken(request);
      if (renewed.accessToken && !renewed.expired) {
        latestJwt = renewed.refreshedJwt;
        upstream = await fetch(targetUrl, {
          headers: {
            Authorization: `Bearer ${renewed.accessToken}`,
          },
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        });
      }
    }

    if (upstream.status === 401) {
      const unauth = NextResponse.json(
        { detail: "Your session has expired. Please sign in again." },
        { status: 401 },
      );
      clearAuthSessionCookies(unauth, request);
      return unauth;
    }

    if (!upstream.ok) {
      const emptyRes = new NextResponse(null, { status: upstream.status });
      if (latestJwt) {
        await persistRefreshedSessionCookie(emptyRes, latestJwt);
      }
      return emptyRes;
    }

    const bytes = await upstream.arrayBuffer();
    const rawContentType = (
      upstream.headers.get("content-type") ?? ""
    )
      .split(";")[0]
      .trim()
      .toLowerCase();
    const safeContentType = ALLOWED_MIME_TYPES.has(rawContentType)
      ? rawContentType
      : "application/octet-stream";

    const hasVersion = Boolean(request.nextUrl.searchParams.get("v"));
    const response = new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": safeContentType,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": hasVersion
          ? "private, max-age=300"
          : "private, max-age=60",
      },
    });
    if (latestJwt) {
      await persistRefreshedSessionCookie(response, latestJwt);
    }
    return response;
  } catch {
    return NextResponse.json(
      { detail: "Unable to load profile picture." },
      { status: 502 },
    );
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json(
      { detail: "Cross-origin state-changing request was blocked." },
      { status: 403 },
    );
  }
  const tokenState = await resolveServerAccessToken(request);
  if (tokenState.expired || !tokenState.accessToken || !tokenState.jwt?.sub) {
    const res = NextResponse.json(
      { detail: "Your session has expired. Please sign in again." },
      { status: 401 },
    );
    clearAuthSessionCookies(res, request);
    return res;
  }

  let incomingForm: FormData;
  try {
    incomingForm = await request.formData();
  } catch {
    return NextResponse.json(
      { detail: "Multipart form-data request with an image file is required." },
      { status: 400 },
    );
  }

  const rawEntry = incomingForm.get("file");
  const isBlobLike =
    rawEntry !== null &&
    typeof rawEntry === "object" &&
    "arrayBuffer" in rawEntry &&
    typeof (rawEntry as Blob).arrayBuffer === "function" &&
    typeof (rawEntry as Blob).size === "number";
  if (!isBlobLike || (rawEntry as Blob).size <= 0) {
    return NextResponse.json(
      { detail: "Please select an image file to upload." },
      { status: 400 },
    );
  }
  const file = rawEntry as Blob & { name?: string };
  if (file.size > MAX_AVATAR_BYTES) {
    return NextResponse.json(
      { detail: "Profile picture must be 5 MB or smaller." },
      { status: 400 },
    );
  }

  const mimeType = normalizeAvatarMimeType(file.type || "");
  if (
    (!mimeType && !isAllowedImageExtension(file.name)) ||
    (mimeType && !ALLOWED_MIME_TYPES.has(mimeType))
  ) {
    return NextResponse.json(
      { detail: "Only PNG, JPEG, WebP, GIF, BMP, or AVIF images are supported." },
      { status: 400 },
    );
  }

  const fileBytes = await file.arrayBuffer();
  const header = new Uint8Array(fileBytes.slice(0, 12));
  const looksLikeImage =
    (header.length >= 8 && header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47) ||
    (header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) ||
    (header.length >= 6 && header[0] === 0x47 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x38) ||
    (header.length >= 12 && header[0] === 0x52 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x46 && header[8] === 0x57 && header[9] === 0x45 && header[10] === 0x42 && header[11] === 0x50) ||
    (header.length >= 2 && header[0] === 0x42 && header[1] === 0x4d) ||
    (header.length >= 12 && header[4] === 0x66 && header[5] === 0x74 && header[6] === 0x79 && header[7] === 0x70);
  if (!looksLikeImage) {
    return NextResponse.json(
      { detail: "Uploaded file content is not a valid supported image." },
      { status: 400 },
    );
  }
  const fileName = (file.name || "avatar").replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) || "avatar";
  const env = getServerAuthEnv();
  const targetUrl = `${env.apiBaseUrl}/api/v1/employees/me/avatar`;

  const postAvatar = async (accessToken: string) => {
    const forwardForm = new FormData();
    forwardForm.append(
      "file",
      new Blob([fileBytes], { type: mimeType || "application/octet-stream" }),
      fileName,
    );
    return fetch(targetUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: forwardForm,
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  };

  let upstream: Response;
  let activeJwt = tokenState.jwt;
  let latestJwt = tokenState.refreshedJwt;

  try {
    upstream = await postAvatar(tokenState.accessToken);
    if (upstream.status === 401) {
      const renewed = await forceRefreshServerAccessToken(request);
      if (renewed.accessToken && renewed.jwt && !renewed.expired) {
        activeJwt = renewed.jwt;
        latestJwt = renewed.refreshedJwt;
        upstream = await postAvatar(renewed.accessToken);
      }
    }
  } catch {
    return NextResponse.json(
      { detail: "Unable to reach backend profile service." },
      { status: 502 },
    );
  }

  if (upstream.status === 401) {
    const unauth = NextResponse.json(
      { detail: "Your session has expired. Please sign in again." },
      { status: 401 },
    );
    clearAuthSessionCookies(unauth, request);
    return unauth;
  }

  if (!upstream.ok) {
    let detail = `Failed to upload profile picture (HTTP ${upstream.status}).`;
    try {
      const errJson = (await upstream.json()) as {
        message?: string;
        detail?: string;
      };
      detail = errJson.message || errJson.detail || detail;
    } catch {
      // Ignore parse failures
    }
    const errRes = NextResponse.json({ detail }, { status: upstream.status });
    if (latestJwt) {
      await persistRefreshedSessionCookie(errRes, latestJwt);
    }
    return errRes;
  }

  const upstreamJson = (await upstream.json().catch(() => ({}))) as {
    data?: BackendSelfProfilePayload;
  };
  const profile = buildUpdatedProfileFromBackend(
    activeJwt,
    upstreamJson.data ?? null,
    true,
  );
  const res = NextResponse.json({ profile });
  if (latestJwt) {
    await persistRefreshedSessionCookie(res, latestJwt);
  }
  return res;
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json(
      { detail: "Cross-origin state-changing request was blocked." },
      { status: 403 },
    );
  }
  const tokenState = await resolveServerAccessToken(request);
  if (tokenState.expired || !tokenState.accessToken || !tokenState.jwt?.sub) {
    const res = NextResponse.json(
      { detail: "Your session has expired. Please sign in again." },
      { status: 401 },
    );
    clearAuthSessionCookies(res, request);
    return res;
  }

  const env = getServerAuthEnv();
  const targetUrl = `${env.apiBaseUrl}/api/v1/employees/me/avatar`;
  let activeJwt = tokenState.jwt;
  let latestJwt = tokenState.refreshedJwt;

  let upstream = await fetch(targetUrl, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${tokenState.accessToken}`,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);

  if (upstream?.status === 401) {
    const renewed = await forceRefreshServerAccessToken(request);
    if (renewed.accessToken && renewed.jwt && !renewed.expired) {
      activeJwt = renewed.jwt;
      latestJwt = renewed.refreshedJwt;
      upstream = await fetch(targetUrl, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${renewed.accessToken}`,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      }).catch(() => null);
    }
  }

  if (upstream?.status === 401) {
    const unauth = NextResponse.json(
      { detail: "Your session has expired. Please sign in again." },
      { status: 401 },
    );
    clearAuthSessionCookies(unauth, request);
    return unauth;
  }

  if (!upstream || !upstream.ok) {
    return NextResponse.json(
      { detail: "Failed to remove profile picture." },
      { status: upstream?.status ?? 502 },
    );
  }

  const upstreamJson = (await upstream.json().catch(() => ({}))) as {
    data?: BackendSelfProfilePayload;
  };
  const profile = buildUpdatedProfileFromBackend(
    activeJwt,
    upstreamJson.data ?? null,
    false,
  );
  const res = NextResponse.json({ profile });
  if (latestJwt) {
    await persistRefreshedSessionCookie(res, latestJwt);
  }
  return res;
}
