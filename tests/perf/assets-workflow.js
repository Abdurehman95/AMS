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
  "http_req_duration{endpoint:assets_list}": ["p(95)<500"],
  "http_req_duration{endpoint:asset_detail}": ["p(95)<500"],
});

export function setup() {
  const token =
    __ENV.BEARER_TOKEN || fetchToken(__ENV.QA_OFFICER_USER || __ENV.QA_USERNAME, __ENV.QA_PASSWORD);
  if (!token) {
    throw new Error(
      "Missing authentication token. Pass BEARER_TOKEN or QA_USERNAME/QA_PASSWORD to run assets-workflow.js",
    );
  }
  const listRes = http.get(`${BASE_URL}/api/v1/assets?page=0&size=20`, {
    headers: authHeaders(token),
  });
  let sampleAssetId = null;
  if (listRes.status === 200) {
    const content = listRes.json("data.content") || [];
    if (content.length > 0) {
      sampleAssetId = content[0].id;
    }
  }
  return { token, sampleAssetId };
}

export default function (data) {
  const headers = authHeaders(data.token);

  const listRes = http.get(`${BASE_URL}/api/v1/assets?page=0&size=20`, {
    headers,
    tags: { endpoint: "assets_list" },
  });
  check(listRes, {
    "assets list 200": (r) => r.status === 200,
    "assets list success": (r) => r.json("success") === true,
  });

  if (data.sampleAssetId) {
    const detailRes = http.get(`${BASE_URL}/api/v1/assets/${data.sampleAssetId}`, {
      headers,
      tags: { endpoint: "asset_detail" },
    });
    check(detailRes, {
      "asset detail 200": (r) => r.status === 200,
    });
  }

  // Optional write workload (disabled by default to keep shared environments clean).
  if (ENABLE_WRITES && __ENV.QA_STORE_TOKEN) {
    const ref = `K6-REC-${__VU}-${__ITER}-${Date.now()}`;
    const payload = JSON.stringify({
      receivingReference: ref,
      receivingType: "PURCHASE",
      receivedDate: new Date().toISOString().slice(0, 10),
      items: [{ itemName: "k6 Performance Probe", quantity: 1 }],
    });
    const writeRes = http.post(`${BASE_URL}/api/v1/receiving-records`, payload, {
      headers: {
        ...authHeaders(__ENV.QA_STORE_TOKEN),
        "Content-Type": "application/json",
      },
      tags: { endpoint: "receiving_create" },
    });
    check(writeRes, {
      "receiving create 201": (r) => r.status === 201,
    });
  }

  sleep(0.5);
}

