import http from "k6/http";
import { check, sleep } from "k6";
import {
  BASE_URL,
  ENABLE_WRITES,
  authHeaders,
  buildScenarioOptions,
  fetchToken,
} from "./lib/config.js";

export const options = buildScenarioOptions({
  "http_req_duration{endpoint:maintenance_list}": ["p(95)<500"],
  "http_req_duration{endpoint:inventory_report}": ["p(95)<800"],
  "http_req_duration{endpoint:audit_logs}": ["p(95)<600"],
});

export function setup() {
  const token =
    __ENV.BEARER_TOKEN || fetchToken(__ENV.QA_AUDITOR_USER || __ENV.QA_USERNAME, __ENV.QA_PASSWORD);
  if (!token) {
    throw new Error(
      "Missing authentication token. Pass BEARER_TOKEN or QA_USERNAME/QA_PASSWORD to run maintenance-and-reporting.js",
    );
  }
  return { token };
}

export default function (data) {
  const headers = authHeaders(data.token);

  const maintRes = http.get(`${BASE_URL}/api/v1/maintenance/requests?page=0&size=20`, {
    headers,
    tags: { endpoint: "maintenance_list" },
  });
  check(maintRes, {
    "maintenance list 200": (r) => r.status === 200,
  });

  const reportRes = http.get(`${BASE_URL}/api/v1/reports/assets/inventory?page=0&size=20`, {
    headers,
    tags: { endpoint: "inventory_report" },
  });
  check(reportRes, {
    "inventory report 200": (r) => r.status === 200,
  });

  const auditRes = http.get(`${BASE_URL}/api/v1/audit/logs?page=0&size=20`, {
    headers,
    tags: { endpoint: "audit_logs" },
  });
  check(auditRes, {
    "audit logs 200": (r) => r.status === 200,
  });

  if (ENABLE_WRITES && __ENV.QA_CUSTODIAN_TOKEN && __ENV.QA_ASSET_ID) {
    const payload = JSON.stringify({
      assetId: Number(__ENV.QA_ASSET_ID),
      problemDescription: `k6 probe ${__VU}-${__ITER}`,
      priority: "LOW",
      majorMaintenance: false,
    });
    const createRes = http.post(`${BASE_URL}/api/v1/maintenance/requests`, payload, {
      headers: {
        ...authHeaders(__ENV.QA_CUSTODIAN_TOKEN),
        "Content-Type": "application/json",
      },
      tags: { endpoint: "maintenance_create" },
    });
    check(createRes, {
      "maintenance create 201 or 409 duplicate guard": (r) => r.status === 201 || r.status === 409,
    });
  }

  sleep(0.5);
}

