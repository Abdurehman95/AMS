import { NextResponse, type NextRequest } from "next/server";
import { authenticateWithKeycloakCredentials, InvalidCredentialsSignInError } from "@/services/auth-service/keycloak-credentials";
import { clearAuthSessionCookies, persistRefreshedSessionCookie, resolveServerAccessToken } from "@/services/auth-service/session";
import { KeycloakAdminError, updateOwnKeycloakPassword } from "@/services/keycloak-admin/client";

export async function POST(request: NextRequest) {
  const tokenState = await resolveServerAccessToken(request);

  if (tokenState.expired || !tokenState.jwt?.sub) {
    const res = NextResponse.json(
      { detail: "Authentication required to change password." },
      { status: 401 },
    );
    clearAuthSessionCookies(res, request);
    return res;
  }

  const token = tokenState.jwt;
  const callerSub = token.sub ?? "";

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
    const lower = key.toLowerCase();
    if (lower === "userid" || lower === "username" || lower === "sub" || lower === "subjectid") {
      return NextResponse.json(
        { detail: "Users may only change their own password." },
        { status: 403 },
      );
    }
  }

  const currentPassword =
    typeof body.currentPassword === "string" ? body.currentPassword : "";
  const newPassword =
    typeof body.newPassword === "string" ? body.newPassword : "";

  if (!currentPassword || !newPassword) {
    return NextResponse.json(
      { detail: "Current password and new password are required." },
      { status: 400 },
    );
  }

  if (newPassword.length < 8) {
    return NextResponse.json(
      { detail: "New password must be at least 8 characters long." },
      { status: 400 },
    );
  }

  if (newPassword === currentPassword) {
    return NextResponse.json(
      { detail: "New password must be different from your current password." },
      { status: 400 },
    );
  }

  const callerUsername =
    typeof token.preferredUsername === "string" && token.preferredUsername.trim()
      ? token.preferredUsername.trim()
      : typeof token.email === "string" && token.email.trim()
        ? token.email.trim()
        : "";

  if (!callerUsername) {
    return NextResponse.json(
      { detail: "Unable to verify account username from session." },
      { status: 400 },
    );
  }

  try {
    await authenticateWithKeycloakCredentials(callerUsername, currentPassword);
  } catch (err) {
    if (err instanceof InvalidCredentialsSignInError) {
      return NextResponse.json(
        { detail: "Current password is incorrect." },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { detail: "Unable to verify current password against Keycloak." },
      { status: 503 },
    );
  }

  try {
    await updateOwnKeycloakPassword(callerSub, newPassword);
    const res = NextResponse.json({
      updated: true,
      message: "Password updated successfully.",
    });
    if (tokenState.refreshedJwt) {
      await persistRefreshedSessionCookie(res, tokenState.refreshedJwt);
    }
    return res;
  } catch (err) {
    if (err instanceof KeycloakAdminError) {
      return NextResponse.json({ detail: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { detail: "Failed to update password in Keycloak." },
      { status: 502 },
    );
  }
}

