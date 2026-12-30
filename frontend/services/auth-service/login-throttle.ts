/**
 * Supplementary in-memory login throttling at the Next.js credentials boundary.
 *
 * IMPORTANT: Keycloak's realm Brute Force Protection remains the primary
 * authoritative account-lockout control for all existing users.
 *
 * This lightweight helper closes two specific UX/security gaps:
 *  1. Non-existent usernames (error="user_not_found") have no Keycloak userId,
 *     so Keycloak cannot track or throttle repeated attempts against them.
 *  2. Keycloak 26's token endpoint intentionally returns a generic 401
 *     "Invalid user credentials" while an account is temporarily locked, so
 *     tracking repeated failures lets the UI display a clear temporary lockout
 *     message without leaking whether an account exists.
 */

const MAX_ENTRIES = 2000;
const USERNAME_FAILURE_THRESHOLD = 5;
const IP_FAILURE_THRESHOLD = 10;
const BASE_LOCKOUT_MS = 60_000;
const MAX_LOCKOUT_MS = 900_000;
const USERNAME_RESET_WINDOW_MS = 43_200_000; // 12h (matches Keycloak maxDeltaTimeSeconds)
const IP_RESET_WINDOW_MS = 300_000; // 5m

interface FailureBucket {
  failures: number;
  lockouts: number;
  lastFailureAt: number;
  lockedUntil: number;
}

const usernameBuckets = new Map<string, FailureBucket>();
const ipBuckets = new Map<string, FailureBucket>();

function pruneMap(map: Map<string, FailureBucket>, windowMs: number, now: number) {
  for (const [key, bucket] of map) {
    if (bucket.lockedUntil <= now && now - bucket.lastFailureAt > windowMs) {
      map.delete(key);
    }
  }
  while (map.size > MAX_ENTRIES) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }
}

function normalizeUsername(username: string): string {
  return username.trim().toLowerCase().slice(0, 128);
}

function normalizeIp(ip?: string | null): string | null {
  if (!ip) return null;
  const first = ip.split(",")[0]?.trim();
  if (!first || first.length > 64) return null;
  return first;
}

export function extractClientIpFromRequest(request?: Request): string | null {
  if (!request) return null;
  return (
    normalizeIp(request.headers.get("x-forwarded-for")) ??
    normalizeIp(request.headers.get("x-real-ip"))
  );
}

function isBucketLocked(
  map: Map<string, FailureBucket>,
  key: string,
  windowMs: number,
  now: number,
): boolean {
  const bucket = map.get(key);
  if (!bucket) return false;
  if (bucket.lockedUntil > now) {
    return true;
  }
  if (now - bucket.lastFailureAt > windowMs) {
    map.delete(key);
  }
  return false;
}

function recordBucketFailure(
  map: Map<string, FailureBucket>,
  key: string,
  threshold: number,
  windowMs: number,
  now: number,
): boolean {
  pruneMap(map, windowMs, now);
  const existing = map.get(key);
  const expired = !existing || now - existing.lastFailureAt > windowMs;
  const nextFailures = expired ? 1 : existing.failures + 1;
  let nextLockouts = expired ? 0 : existing.lockouts;
  let lockedUntil = expired ? 0 : existing.lockedUntil;
  let triggeredLockout = false;

  if (nextFailures >= threshold && lockedUntil <= now) {
    nextLockouts += 1;
    const waitMs = Math.min(BASE_LOCKOUT_MS * nextLockouts, MAX_LOCKOUT_MS);
    lockedUntil = now + waitMs;
    triggeredLockout = true;
  }

  map.set(key, {
    failures: nextFailures,
    lockouts: nextLockouts,
    lastFailureAt: now,
    lockedUntil,
  });

  return triggeredLockout;
}

export function isLoginTemporarilyLocked(
  username: string,
  clientIp?: string | null,
  now = Date.now(),
): boolean {
  const userKey = normalizeUsername(username);
  if (userKey && isBucketLocked(usernameBuckets, userKey, USERNAME_RESET_WINDOW_MS, now)) {
    return true;
  }
  const ipKey = normalizeIp(clientIp);
  if (ipKey && isBucketLocked(ipBuckets, ipKey, IP_RESET_WINDOW_MS, now)) {
    return true;
  }
  return false;
}

export function recordFailedLoginAttempt(
  username: string,
  clientIp?: string | null,
  now = Date.now(),
): { locked: boolean } {
  let locked = false;
  const userKey = normalizeUsername(username);
  if (userKey) {
    locked =
      recordBucketFailure(
        usernameBuckets,
        userKey,
        USERNAME_FAILURE_THRESHOLD,
        USERNAME_RESET_WINDOW_MS,
        now,
      ) || locked;
  }
  const ipKey = normalizeIp(clientIp);
  if (ipKey) {
    locked =
      recordBucketFailure(
        ipBuckets,
        ipKey,
        IP_FAILURE_THRESHOLD,
        IP_RESET_WINDOW_MS,
        now,
      ) || locked;
  }
  return { locked };
}

export function clearLoginFailures(username: string, clientIp?: string | null): void {
  const userKey = normalizeUsername(username);
  if (userKey) {
    usernameBuckets.delete(userKey);
  }
  const ipKey = normalizeIp(clientIp);
  if (ipKey) {
    ipBuckets.delete(ipKey);
  }
}

export function __resetLoginThrottleForTests(): void {
  usernameBuckets.clear();
  ipBuckets.clear();
}

