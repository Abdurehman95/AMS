import http from "k6/http";
import { check, sleep } from "k6";
import { BASE_URL, buildScenarioOptions, fetchToken } from "./lib/config.js";

export const options = buildScenarioOptions({
  "http_req_duration{endpoint:public_stats}": ["p(95)<300"],
});

export function setup() {
  // Optional single token check if QA credentials are provided (safe: runs once).
  const user = __ENV.QA_USERNAME || "";
  const pass = __ENV.QA_PASSWORD || "";
  const tokenOk = user && pass ? Boolean(fetchToken(user, pass)) : null;
  return { tokenOk };
}

export default function () {
  const statsRes = http.get(`${BASE_URL}/api/v1/public/statistics`, {
    tags: { endpoint: "public_stats" },
  });
  check(statsRes, {
    "public stats 200": (r) => r.status === 200,
    "public stats contains approved metrics": (r) => {
      try {
        const body = r.json();
        return (
          body &&
          typeof body.totalRegisteredAssets === "number" &&
          typeof body.completedMaintenanceCases === "number" &&
          typeof body.pendingRequests === "number"
        );
      } catch {
        return false;
      }
    },
  });

  const healthRes = http.get(`${BASE_URL}/actuator/health`, {
    tags: { endpoint: "gateway_health" },
  });
  check(healthRes, {
    "gateway health 200": (r) => r.status === 200,
  });

  sleep(0.5);
}

