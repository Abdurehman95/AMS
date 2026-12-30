import http from "k6/http";
import { check } from "k6";

export const BASE_URL = (__ENV.BASE_URL || "http://localhost:8080").replace(/\/+$/, "");
export const KEYCLOAK_URL = (__ENV.KEYCLOAK_URL || "http://localhost:8180").replace(/\/+$/, "");
export const KEYCLOAK_REALM = __ENV.KEYCLOAK_REALM || "asset-erp";
export const KEYCLOAK_CLIENT_ID = __ENV.KEYCLOAK_CLIENT_ID || "asset-erp-web";
export const ENABLE_WRITES = String(__ENV.ENABLE_WRITES || "false").toLowerCase() === "true";

/**
 * Resolve k6 stages/VUs for the requested scenario:
 *   baseline | normal | increased | higher | stress
 */
export function buildScenarioOptions(extraThresholds = {}) {
  const scenario = (__ENV.SCENARIO || "baseline").toLowerCase();
  const customVus = __ENV.VUS ? Number(__ENV.VUS) : null;
  const customDuration = __ENV.DURATION || null;

  let options;
  if (customVus && customDuration) {
    options = { vus: customVus, duration: customDuration };
  } else {
    switch (scenario) {
      case "normal":
        options = { vus: 10, duration: "5m" };
        break;
      case "increased":
        options = { vus: 25, duration: "5m" };
        break;
      case "higher":
        options = { vus: 50, duration: "5m" };
        break;
      case "stress":
        options = {
          stages: [
            { duration: "1m", target: 10 },
            { duration: "2m", target: 25 },
            { duration: "2m", target: 50 },
            { duration: "2m", target: 100 },
            { duration: "1m", target: 0 },
          ],
        };
        break;
      case "baseline":
      default:
        options = { vus: 5, duration: "1m" };
        break;
    }
  }

  return {
    ...options,
    thresholds: {
      http_req_failed: ["rate<0.01"],
      http_req_duration: ["p(90)<400", "p(95)<500"],
      ...extraThresholds,
    },
    summaryTrendStats: ["avg", "min", "med", "max", "p(90)", "p(95)", "p(99)"],
  };
}

/**
 * Obtain a Keycloak bearer token once in setup() so load tests do not trip
 * brute-force detection or per-IP login throttles.
 */
export function fetchToken(username, password) {
  if (!username || !password) {
    return null;
  }
  const url = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`;
  const res = http.post(url, {
    grant_type: "password",
    client_id: KEYCLOAK_CLIENT_ID,
    username,
    password,
  });
  const ok = check(res, {
    "keycloak token status 200": (r) => r.status === 200,
    "keycloak returned access_token": (r) => {
      try {
        return Boolean(r.json("access_token"));
      } catch {
        return false;
      }
    },
  });
  if (!ok) {
    console.warn(`Token fetch failed for ${username}: HTTP ${res.status}`);
    return null;
  }
  return res.json("access_token");
}

export function authHeaders(token) {
  const headers = { Accept: "application/json" };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

