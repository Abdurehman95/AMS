import { getServerAuthEnv } from "@/services/auth-service/env.server";
import { validatePasswordPolicy } from "@/shared/constants/password-policy";
import { APPLICATION_ROLES } from "@/shared/constants/roles";

export interface KeycloakActorUser {
  id: string;
  username: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  enabled: boolean;
  createdTimestamp: number | null;
  roles: string[];
}

export class KeycloakAdminError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "KeycloakAdminError";
    this.status = status;
    this.code = code;
  }
}

interface RawKeycloakUser {
  id: string;
  username: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  emailVerified?: boolean;
  enabled?: boolean;
  createdTimestamp?: number;
}

interface RawKeycloakRole {
  id: string;
  name: string;
  description?: string;
}

const VALID_ROLE_SET = new Set<string>(APPLICATION_ROLES);
const KEYCLOAK_RESERVED_ROLES = new Set<string>([
  "offline_access",
  "uma_authorization",
  "INTERNAL_SERVICE",
]);

function isManagedAppRoleName(name: string): boolean {
  const trimmed = name.trim();
  if (!trimmed) return false;
  if (KEYCLOAK_RESERVED_ROLES.has(trimmed)) return false;
  if (trimmed.startsWith("default-roles-")) return false;
  return true;
}

function assertServerOnly() {
  if (typeof window !== "undefined") {
    throw new Error("Keycloak admin client may only execute on the server.");
  }
}

function resolveAdminCredentials(): { username: string; password: string } {
  const username = process.env.KEYCLOAK_ADMIN?.trim() ?? "";
  const password = process.env.KEYCLOAK_ADMIN_PASSWORD?.trim() ?? "";
  if (!username || !password) {
    throw new KeycloakAdminError(
      503,
      "KEYCLOAK_ADMIN_UNCONFIGURED",
      "Server environment variables KEYCLOAK_ADMIN and KEYCLOAK_ADMIN_PASSWORD are required for user and role management.",
    );
  }
  return { username, password };
}

let cachedAdminToken: {
  token: string;
  keycloakUrl: string;
  realm: string;
  expiresAtMs: number;
} | null = null;
let inflightAdminTokenPromise: Promise<{
  token: string;
  keycloakUrl: string;
  realm: string;
}> | null = null;

async function fetchAdminToken(): Promise<{
  token: string;
  keycloakUrl: string;
  realm: string;
}> {
  assertServerOnly();
  const env = getServerAuthEnv();
  const now = Date.now();
  if (
    cachedAdminToken &&
    cachedAdminToken.keycloakUrl === env.keycloakUrl &&
    cachedAdminToken.realm === env.keycloakRealm &&
    now < cachedAdminToken.expiresAtMs
  ) {
    return {
      token: cachedAdminToken.token,
      keycloakUrl: cachedAdminToken.keycloakUrl,
      realm: cachedAdminToken.realm,
    };
  }
  if (inflightAdminTokenPromise) {
    return inflightAdminTokenPromise;
  }

  inflightAdminTokenPromise = (async () => {
    const creds = resolveAdminCredentials();
    const body = new URLSearchParams({
      client_id: "admin-cli",
      grant_type: "password",
      username: creds.username,
      password: creds.password,
    });

    let res: Response;
    try {
      res = await fetch(
        `${env.keycloakUrl}/realms/master/protocol/openid-connect/token`,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: body.toString(),
          cache: "no-store",
        },
      );
    } catch {
      throw new KeycloakAdminError(
        503,
        "KEYCLOAK_UNREACHABLE",
        "Unable to reach Keycloak Admin token endpoint.",
      );
    }

    if (!res.ok) {
      throw new KeycloakAdminError(
        502,
        "KEYCLOAK_ADMIN_AUTH_FAILED",
        `Keycloak admin authentication failed with HTTP ${res.status}. Check KEYCLOAK_ADMIN / KEYCLOAK_ADMIN_PASSWORD.`,
      );
    }

    const json = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (!json.access_token) {
      throw new KeycloakAdminError(
        502,
        "KEYCLOAK_ADMIN_AUTH_FAILED",
        "Keycloak admin token response did not contain an access token.",
      );
    }

    const ttlMs = Math.max(5_000, ((json.expires_in ?? 60) - 20) * 1000);
    cachedAdminToken = {
      token: json.access_token,
      keycloakUrl: env.keycloakUrl,
      realm: env.keycloakRealm,
      expiresAtMs: Date.now() + ttlMs,
    };

    return {
      token: json.access_token,
      keycloakUrl: env.keycloakUrl,
      realm: env.keycloakRealm,
    };
  })().finally(() => {
    inflightAdminTokenPromise = null;
  });

  return inflightAdminTokenPromise;
}

async function kcJson<T>(
  url: string,
  token: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    let detail = `Keycloak returned HTTP ${res.status}.`;
    try {
      const errBody = (await res.json()) as {
        errorMessage?: string;
        error?: string;
      };
      detail = errBody.errorMessage || errBody.error || detail;
    } catch {
      // Ignore parse failures
    }
    throw new KeycloakAdminError(
      res.status >= 400 && res.status < 500 ? res.status : 502,
      "KEYCLOAK_ADMIN_ERROR",
      detail,
    );
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

function toAppRoles(raw: RawKeycloakRole[]): string[] {
  return raw
    .map((r) => r.name)
    .filter((name) => isManagedAppRoleName(name));
}

async function resolveRealmRoleMap(
  keycloakUrl: string,
  realm: string,
  token: string,
): Promise<Map<string, RawKeycloakRole>> {
  const allRoles = await kcJson<RawKeycloakRole[]>(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/roles`,
    token,
  );
  const byName = new Map<string, RawKeycloakRole>();
  for (const role of allRoles) {
    if (isManagedAppRoleName(role.name)) {
      byName.set(role.name, role);
    }
  }
  return byName;
}

async function loadSingleUser(
  keycloakUrl: string,
  realm: string,
  token: string,
  rawUser: RawKeycloakUser,
): Promise<KeycloakActorUser> {
  const userRoles = await kcJson<RawKeycloakRole[]>(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(rawUser.id)}/role-mappings/realm`,
    token,
  );
  return {
    id: rawUser.id,
    username: rawUser.username,
    firstName: rawUser.firstName ?? null,
    lastName: rawUser.lastName ?? null,
    email: rawUser.email ?? null,
    enabled: rawUser.enabled ?? true,
    createdTimestamp: rawUser.createdTimestamp ?? null,
    roles: toAppRoles(userRoles),
  };
}

export async function listKeycloakActorUsers(
  search?: string,
): Promise<KeycloakActorUser[]> {
  const { token, keycloakUrl, realm } = await fetchAdminToken();
  const qs = new URLSearchParams({ max: "200" });
  if (search && search.trim()) {
    qs.set("search", search.trim());
  }

  const rawUsers = await kcJson<RawKeycloakUser[]>(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users?${qs.toString()}`,
    token,
  );

  const actorUsers = rawUsers.filter(
    (u) => !u.username.startsWith("service-account-"),
  );

  // Bound concurrent role-mapping lookups so large user lists do not stampede Keycloak.
  const results: KeycloakActorUser[] = new Array(actorUsers.length);
  const concurrency = Math.min(8, Math.max(1, actorUsers.length));
  let cursor = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (cursor < actorUsers.length) {
        const index = cursor++;
        results[index] = await loadSingleUser(
          keycloakUrl,
          realm,
          token,
          actorUsers[index],
        );
      }
    }),
  );
  return results;
}

export async function updateKeycloakUserRoles(
  userId: string,
  desiredRoles: string[],
): Promise<KeycloakActorUser> {
  const filteredRoles = Array.from(
    new Set(
      desiredRoles
        .map((r) => r.trim())
        .filter((r) => isManagedAppRoleName(r)),
    ),
  );
  const { token, keycloakUrl, realm } = await fetchAdminToken();

  const rawUser = await kcJson<RawKeycloakUser>(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(userId)}`,
    token,
  );
  const currentUser = await loadSingleUser(keycloakUrl, realm, token, rawUser);

  const currentlyHasAdmin = currentUser.roles.includes("SYSTEM_ADMIN");
  const wantsAdmin = filteredRoles.includes("SYSTEM_ADMIN");
  if (currentlyHasAdmin && !wantsAdmin) {
    const admins = await kcJson<RawKeycloakUser[]>(
      `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/roles/SYSTEM_ADMIN/users?max=50`,
      token,
    );
    const activeAdmins = admins.filter(
      (u) => (u.enabled ?? true) && !u.username.startsWith("service-account-"),
    );
    if (activeAdmins.length <= 1 && activeAdmins.some((u) => u.id === userId)) {
      throw new KeycloakAdminError(
        409,
        "LAST_SYSTEM_ADMIN",
        "Cannot remove SYSTEM_ADMIN from the last active System Administrator.",
      );
    }
  }

  const realmRoleMap = await resolveRealmRoleMap(keycloakUrl, realm, token);
  const currentSet = new Set(currentUser.roles);
  const desiredSet = new Set(filteredRoles);

  const toAdd = filteredRoles
    .filter((r) => !currentSet.has(r))
    .map((r) => realmRoleMap.get(r))
    .filter((r): r is RawKeycloakRole => Boolean(r));

  const toRemove = currentUser.roles
    .filter((r) => !desiredSet.has(r))
    .map((r) => realmRoleMap.get(r))
    .filter((r): r is RawKeycloakRole => Boolean(r));

  const mappingUrl = `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(userId)}/role-mappings/realm`;

  if (toAdd.length > 0) {
    await kcJson<void>(mappingUrl, token, {
      method: "POST",
      body: JSON.stringify(toAdd),
    });
  }

  if (toRemove.length > 0) {
    await kcJson<void>(mappingUrl, token, {
      method: "DELETE",
      body: JSON.stringify(toRemove),
    });
  }

  return loadSingleUser(keycloakUrl, realm, token, rawUser);
}

export async function createKeycloakActorUser(input: {
  username: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  password: string;
  enabled?: boolean;
  roles: string[];
}): Promise<KeycloakActorUser> {
  const { token, keycloakUrl, realm } = await fetchAdminToken();
  const username = input.username.trim();
  if (!username || !input.password) {
    throw new KeycloakAdminError(
      400,
      "VALIDATION_ERROR",
      "Username and password are required.",
    );
  }
  const passwordError = validatePasswordPolicy(input.password);
  if (passwordError) {
    throw new KeycloakAdminError(400, "VALIDATION_ERROR", passwordError);
  }

  const createRes = await fetch(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        username,
        firstName: input.firstName?.trim() || undefined,
        lastName: input.lastName?.trim() || undefined,
        email: input.email?.trim() || undefined,
        enabled: input.enabled ?? true,
        emailVerified: false,
        credentials: [
          {
            type: "password",
            value: input.password,
            temporary: false,
          },
        ],
      }),
      cache: "no-store",
    },
  );

  if (!createRes.ok) {
    let detail = `Failed to create user (HTTP ${createRes.status}).`;
    try {
      const errBody = (await createRes.json()) as {
        errorMessage?: string;
        error?: string;
      };
      detail = errBody.errorMessage || errBody.error || detail;
    } catch {
      // Ignore parse failures
    }
    throw new KeycloakAdminError(
      createRes.status === 409 ? 409 : 400,
      "KEYCLOAK_USER_CREATE_FAILED",
      detail,
    );
  }

  const location = createRes.headers.get("location");
  let createdId = location?.split("/").pop() ?? "";
  if (!createdId) {
    const matched = await kcJson<RawKeycloakUser[]>(
      `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users?username=${encodeURIComponent(username)}&exact=true`,
      token,
    );
    createdId = matched[0]?.id ?? "";
  }

  if (!createdId) {
    throw new KeycloakAdminError(
      502,
      "KEYCLOAK_USER_LOOKUP_FAILED",
      "User created in Keycloak but subject ID could not be resolved.",
    );
  }

  const validRoles = input.roles.filter((r) => isManagedAppRoleName(r));
  if (validRoles.length > 0) {
    return updateKeycloakUserRoles(createdId, validRoles);
  }

  const rawUser = await kcJson<RawKeycloakUser>(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(createdId)}`,
    token,
  );
  return loadSingleUser(keycloakUrl, realm, token, rawUser);
}

export async function getKeycloakUserById(
  userId: string,
): Promise<KeycloakActorUser> {
  const { token, keycloakUrl, realm } = await fetchAdminToken();
  const rawUser = await kcJson<RawKeycloakUser>(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(userId)}`,
    token,
  );
  return loadSingleUser(keycloakUrl, realm, token, rawUser);
}

export async function setKeycloakUserEnabled(
  userId: string,
  enabled: boolean,
): Promise<KeycloakActorUser> {
  const { token, keycloakUrl, realm } = await fetchAdminToken();

  const rawUser = await kcJson<RawKeycloakUser>(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(userId)}`,
    token,
  );
  const currentUser = await loadSingleUser(keycloakUrl, realm, token, rawUser);

  if (!enabled && currentUser.roles.includes("SYSTEM_ADMIN")) {
    const admins = await kcJson<RawKeycloakUser[]>(
      `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/roles/SYSTEM_ADMIN/users?max=50`,
      token,
    );
    const activeAdmins = admins.filter(
      (u) => (u.enabled ?? true) && !u.username.startsWith("service-account-"),
    );
    if (activeAdmins.length <= 1 && activeAdmins.some((u) => u.id === userId)) {
      throw new KeycloakAdminError(
        409,
        "LAST_SYSTEM_ADMIN",
        "Cannot disable the last active System Administrator.",
      );
    }
  }

  await kcJson<void>(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(userId)}`,
    token,
    {
      method: "PUT",
      body: JSON.stringify({ enabled }),
    },
  );

  return {
    ...currentUser,
    enabled,
  };
}

export async function updateKeycloakActorUser(
  userId: string,
  input: {
    firstName?: string;
    lastName?: string;
    email?: string;
    enabled?: boolean;
  },
): Promise<KeycloakActorUser> {
  const { token, keycloakUrl, realm } = await fetchAdminToken();

  const rawUser = await kcJson<RawKeycloakUser>(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(userId)}`,
    token,
  );
  const currentUser = await loadSingleUser(keycloakUrl, realm, token, rawUser);

  if (input.enabled === false && currentUser.roles.includes("SYSTEM_ADMIN")) {
    const admins = await kcJson<RawKeycloakUser[]>(
      `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/roles/SYSTEM_ADMIN/users?max=50`,
      token,
    );
    const activeAdmins = admins.filter(
      (u) => (u.enabled ?? true) && !u.username.startsWith("service-account-"),
    );
    if (activeAdmins.length <= 1 && activeAdmins.some((u) => u.id === userId)) {
      throw new KeycloakAdminError(
        409,
        "LAST_SYSTEM_ADMIN",
        "Cannot disable the last active System Administrator.",
      );
    }
  }

  await kcJson<void>(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(userId)}`,
    token,
    {
      method: "PUT",
      body: JSON.stringify({
        username: rawUser.username,
        firstName:
          input.firstName !== undefined
            ? input.firstName.trim() || null
            : rawUser.firstName ?? null,
        lastName:
          input.lastName !== undefined
            ? input.lastName.trim() || null
            : rawUser.lastName ?? null,
        email:
          input.email !== undefined
            ? input.email.trim() || null
            : rawUser.email ?? null,
        enabled:
          typeof input.enabled === "boolean"
            ? input.enabled
            : rawUser.enabled ?? true,
      }),
    },
  );

  const updatedRaw = await kcJson<RawKeycloakUser>(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(userId)}`,
    token,
  );
  return loadSingleUser(keycloakUrl, realm, token, updatedRaw);
}

export async function ensureKeycloakRealmRole(
  name: string,
  description?: string,
): Promise<void> {
  const cleanName = name.trim();
  if (!isManagedAppRoleName(cleanName)) {
    throw new KeycloakAdminError(
      400,
      "INVALID_ROLE_NAME",
      "Cannot create a reserved Keycloak role name.",
    );
  }
  const { token, keycloakUrl, realm } = await fetchAdminToken();
  const realmRoleMap = await resolveRealmRoleMap(keycloakUrl, realm, token);
  if (realmRoleMap.has(cleanName)) {
    return;
  }

  await kcJson<void>(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/roles`,
    token,
    {
      method: "POST",
      body: JSON.stringify({
        name: cleanName,
        description: description?.trim() || undefined,
      }),
    },
  );
}

export async function deleteKeycloakRealmRole(name: string): Promise<void> {
  const cleanName = name.trim();
  if (!cleanName || VALID_ROLE_SET.has(cleanName) || KEYCLOAK_RESERVED_ROLES.has(cleanName)) {
    throw new KeycloakAdminError(
      409,
      "SYSTEM_ROLE_PROTECTED",
      `Protected role '${cleanName}' cannot be deleted from Keycloak.`,
    );
  }

  const { token, keycloakUrl, realm } = await fetchAdminToken();
  const realmRoleMap = await resolveRealmRoleMap(keycloakUrl, realm, token);
  if (!realmRoleMap.has(cleanName)) {
    return;
  }

  await kcJson<void>(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/roles/${encodeURIComponent(cleanName)}`,
    token,
    { method: "DELETE" },
  );
}

export async function updateOwnKeycloakPassword(
  userId: string,
  newPassword: string,
): Promise<void> {
  assertServerOnly();
  const cleanUserId = userId.trim();
  if (!cleanUserId) {
    throw new KeycloakAdminError(
      400,
      "VALIDATION_ERROR",
      "Valid user ID is required.",
    );
  }
  const passwordError = validatePasswordPolicy(newPassword);
  if (passwordError) {
    throw new KeycloakAdminError(400, "VALIDATION_ERROR", passwordError);
  }

  const { token, keycloakUrl, realm } = await fetchAdminToken();
  await kcJson<void>(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(cleanUserId)}/reset-password`,
    token,
    {
      method: "PUT",
      body: JSON.stringify({
        type: "password",
        value: newPassword,
        temporary: false,
      }),
    },
  );
}

export async function logoutKeycloakUserSessions(userId: string): Promise<void> {
  assertServerOnly();
  const cleanUserId = userId.trim();
  if (!cleanUserId) {
    throw new KeycloakAdminError(400, "VALIDATION_ERROR", "User ID is required.");
  }
  const { token, keycloakUrl, realm } = await fetchAdminToken();
  await kcJson<void>(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(cleanUserId)}/logout`,
    token,
    { method: "POST" },
  );
}

export async function updateOwnKeycloakProfile(
  userId: string,
  input: { firstName: string; lastName: string; email: string },
): Promise<void> {
  assertServerOnly();
  const cleanUserId = userId.trim();
  if (!cleanUserId) {
    throw new KeycloakAdminError(400, "VALIDATION_ERROR", "User ID is required.");
  }
  const { token, keycloakUrl, realm } = await fetchAdminToken();
  const existing = await kcJson<RawKeycloakUser>(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(cleanUserId)}`,
    token,
  );
  await kcJson<void>(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(cleanUserId)}`,
    token,
    {
      method: "PUT",
      body: JSON.stringify({
        username: existing.username,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        email: input.email.trim(),
        enabled: existing.enabled ?? true,
        emailVerified: existing.email === input.email.trim() ? (existing.emailVerified ?? false) : false,
      }),
    },
  );
}

