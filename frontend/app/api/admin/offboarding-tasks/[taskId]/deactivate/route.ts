import { NextResponse, type NextRequest } from "next/server";
import { requireSystemAdminApi } from "@/app/api/admin/keycloak/guard";
import { isSameOriginMutation } from "@/services/auth-service/csrf";
import { getServerAuthEnv } from "@/services/auth-service/env.server";
import {
  getKeycloakUserById,
  KeycloakAdminError,
  logoutKeycloakUserSessions,
  setKeycloakUserEnabled,
} from "@/services/keycloak-admin/client";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ taskId: string }> },
) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json(
      { detail: "Cross-origin state-changing request was blocked." },
      { status: 403 },
    );
  }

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

  const gatewayUrl = getServerAuthEnv().apiBaseUrl;

  const backendHeaders = {
    Authorization: `Bearer ${auth.accessToken}`,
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

  // 2. Check live Keycloak account state, disable (never delete), and revoke active sessions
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
    try {
      await logoutKeycloakUserSessions(keycloakUserId);
    } catch {
      // Best-effort session revocation; account is already disabled in Keycloak.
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
