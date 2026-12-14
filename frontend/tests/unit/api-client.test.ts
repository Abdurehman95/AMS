import { describe, expect, it } from "vitest";
import { AxiosError, AxiosHeaders } from "axios";
import { ApiClientError, normalizeApiError } from "@/services/api-client";
import { getKeycloakOidcConfig } from "@/services/auth-service";
import { ROLE_DASHBOARD_ROUTES } from "@/shared/constants/roles";

describe("api-client error normalization and configuration", () => {
  it("normalizes RFC 9457 ProblemDetail responses into ApiClientError", () => {
    const axiosError = new AxiosError(
      "Request failed with status code 409",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 409,
        statusText: "Conflict",
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: {
          status: 409,
          title: "Data conflict",
          detail: "Asset tag already exists.",
          errorCode: "RESOURCE_CONFLICT",
          correlationId: "corr-123",
        },
      },
    );

    const normalized = normalizeApiError(axiosError);
    expect(normalized).toBeInstanceOf(ApiClientError);
    expect(normalized.status).toBe(409);
    expect(normalized.errorCode).toBe("RESOURCE_CONFLICT");
    expect(normalized.correlationId).toBe("corr-123");
    expect(normalized.message).toBe("Asset tag already exists.");
  });

  it("exposes Keycloak OIDC PKCE defaults matching asset-erp realm", () => {
    const cfg = getKeycloakOidcConfig();
    expect(cfg.realm).toBe("asset-erp");
    expect(cfg.clientId).toBe("asset-erp-web");
    expect(cfg.pkceMethod).toBe("S256");
    expect(Object.keys(ROLE_DASHBOARD_ROUTES)).toHaveLength(7);
  });
});

