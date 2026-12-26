import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { requireSystemAdminApi } from "@/app/api/admin/keycloak/guard";
import { getAuthCookieConfig } from "@/services/auth-service/auth-config";
import { getServerAuthEnv } from "@/services/auth-service/env.server";
import {
  getKeycloakUserById,
  KeycloakAdminError,
  setKeycloakUserEnabled,
} from "@/services/keycloak-admin/client";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ taskId: string }> },
) {
  const auth = await requireSystemAdminApi(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  const { taskId } = await context.params;
  if (!/^\d+$/.test(taskId)) {
    return NextResponse.json(
      { detail: "Invalid deactivation task ID." },
      { status: 400 },
    );
  }

  const env = getServerAuthEnv();
  const cookieCfg = getAuthCookieConfig();
  const token = await getToken({
    req: request,
    secret: env.authSecret,
    secureCookie: cookieCfg.useSecureCookies,
    salt: cookieCfg.sessionTokenName,
  });

  if (!token || typeof token.accessToken !== "string") {
    return NextResponse.json(
      { detail: "Authenticated backend token required." },
      { status: 401 },
    );
  }

  const gatewayUrl = (
    process.env.API_GATEWAY_URL ??
    process.env.NEXT_PUBLIC_API_GATEWAY_URL ??
    "http://localhost:8080"
  ).replace(/\/+$/, "");

  const backendHeaders = {
    Authorization: `Bearer ${token.accessToken}`,
    "Content-Type": "application/json",
  };

  // 1. Start attempt transactionally in asset-service (locks row, prevents concurrent duplicate deactivation)
  const startRes = await fetch(
    `${gatewayUrl}/api/v1/offboarding-checklists/deactivation-tasks/${taskId}/attempts/start`,
    { method: "POST", headers: backendHeaders, cache: "no-store" },
  );

  if (!startRes.ok) {
    let detail = "Unable to start account deactivation attempt.";
    try {
      const errJson = (await startRes.json()) as { detail?: string; message?: string };
      detail = errJson.detail || errJson.message || detail;
    } catch {
      // ignore parse failures
    }
    return NextResponse.json({ detail }, { status: startRes.status });
  }

  const startJson = (await startRes.json()) as {
    data: {
      attemptId: number;
      taskId: number;
      keycloakUserId: string;
      taskReference: string;
    };
  };
  const { attemptId, keycloakUserId } = startJson.data;

  // 2. Check live Keycloak account state and disable (never delete)
  let succeeded = false;
  let alreadyDisabled = false;
  let errorMessage: string | undefined;

  try {
    const kcUser = await getKeycloakUserById(keycloakUserId);
    if (!kcUser.enabled) {
      succeeded = true;
      alreadyDisabled = true;
    } else {
      await setKeycloakUserEnabled(keycloakUserId, false);
      succeeded = true;
    }
  } catch (err) {
    succeeded = false;
    errorMessage =
      err instanceof KeycloakAdminError
        ? `${err.code}: ${err.message}`
        : "Failed to disable user account in Keycloak.";
  }

  // 3. Record actual outcome in asset-service
  const completeRes = await fetch(
    `${gatewayUrl}/api/v1/offboarding-checklists/deactivation-tasks/${taskId}/attempts/${attemptId}/complete`,
    {
      method: "POST",
      headers: backendHeaders,
      body: JSON.stringify({
        succeeded,
        alreadyDisabled,
        errorMessage,
      }),
      cache: "no-store",
    },
  );

  if (!completeRes.ok) {
    return NextResponse.json(
      {
        detail: succeeded
          ? "Keycloak account was disabled, but updating the task record failed."
          : "Keycloak deactivation failed and recording the failure also failed.",
      },
      { status: 502 },
    );
  }

  const completeJson = await completeRes.json();
  return NextResponse.json(completeJson, { status: succeeded ? 200 : 502 });
}

