import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { getAuthCookieConfig } from "@/services/auth-service/auth-config";
import { getServerAuthEnv } from "@/services/auth-service/env.server";
import type { ApplicationRole } from "@/shared/constants/roles";
import packageJson from "../../../../package.json";

export interface ServiceHealthCheckResult {
  id: string;
  name: string;
  status: "UP" | "DOWN" | "UNAVAILABLE";
  statusCode: number | null;
  responseTimeMs: number;
  version?: string | null;
  databaseStatus?: string | null;
  detail: string;
}

export interface SystemInformationPayload {
  applicationName: string;
  frontendVersion: string;
  keycloakRealm: string;
  checkedAt: string;
  services: ServiceHealthCheckResult[];
}

async function probeEndpoint(params: {
  id: string;
  name: string;
  healthUrl: string;
  infoUrl?: string;
  expectJsonHealth?: boolean;
}): Promise<ServiceHealthCheckResult> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);

  try {
    const res = await fetch(params.healthUrl, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
    const elapsed = Date.now() - started;

    let status: ServiceHealthCheckResult["status"] = res.ok ? "UP" : "DOWN";
    let databaseStatus: string | null = null;
    let detail = res.ok
      ? "Service health endpoint responded UP."
      : `Health probe returned HTTP ${res.status}.`;
    let version: string | null = null;

    if (params.expectJsonHealth !== false && res.ok) {
      try {
        const json = (await res.json()) as {
          status?: string;
          components?: { db?: { status?: string } };
        };
        if (json.status) {
          status = json.status === "UP" ? "UP" : "DOWN";
          detail = `Actuator reports status=${json.status}.`;
        }
        if (json.components?.db?.status) {
          databaseStatus = json.components.db.status;
        }
      } catch {
        // Non-JSON 200 response still indicates reachable endpoint.
      }
    }

    if (params.infoUrl && res.ok) {
      try {
        const infoRes = await fetch(params.infoUrl, {
          method: "GET",
          cache: "no-store",
          signal: AbortSignal.timeout(1500),
        });
        if (infoRes.ok) {
          const infoJson = (await infoRes.json()) as {
            build?: { version?: string };
            app?: { version?: string };
          };
          version = infoJson.build?.version ?? infoJson.app?.version ?? null;
        }
      } catch {
        // Info endpoint is optional.
      }
    }

    return {
      id: params.id,
      name: params.name,
      status,
      statusCode: res.status,
      responseTimeMs: elapsed,
      version,
      databaseStatus,
      detail,
    };
  } catch {
    return {
      id: params.id,
      name: params.name,
      status: "UNAVAILABLE",
      statusCode: null,
      responseTimeMs: Date.now() - started,
      version: null,
      databaseStatus: null,
      detail: "Health endpoint unreachable or timed out.",
    };
  } finally {
    clearTimeout(timer);
  }
}

function normalizeServiceOrigin(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, "");
}

export async function GET(request: NextRequest) {
  const env = getServerAuthEnv();
  const cookieCfg = getAuthCookieConfig();

  const token = await getToken({
    req: request,
    secret: env.authSecret,
    secureCookie: cookieCfg.useSecureCookies,
    salt: cookieCfg.sessionTokenName,
  });

  if (!token?.sub || token.error === "RefreshAccessTokenError") {
    return NextResponse.json(
      {
        status: 401,
        title: "Authentication required",
        detail: "Sign in to view system health information.",
        errorCode: "UNAUTHENTICATED",
      },
      { status: 401 },
    );
  }

  const roles = (
    Array.isArray(token.roles) ? token.roles : []
  ) as ApplicationRole[];

  if (!roles.includes("SYSTEM_ADMIN")) {
    return NextResponse.json(
      {
        status: 403,
        title: "Access denied",
        detail: "SYSTEM_ADMIN role is required for system health monitoring.",
        errorCode: "ACCESS_DENIED",
      },
      { status: 403 },
    );
  }

  const gatewayBase = normalizeServiceOrigin(env.apiBaseUrl);
  const discoveryBase = normalizeServiceOrigin(
    process.env.DISCOVERY_SERVICE_URL ?? "http://localhost:8761",
  );
  const assetBase = normalizeServiceOrigin(
    process.env.ASSET_SERVICE_URL ?? "http://localhost:8081",
  );
  const maintenanceBase = normalizeServiceOrigin(
    process.env.MAINTENANCE_SERVICE_URL ?? "http://localhost:8082",
  );
  const reportingBase = normalizeServiceOrigin(
    process.env.REPORTING_SERVICE_URL ?? "http://localhost:8083",
  );

  const services = await Promise.all([
    probeEndpoint({
      id: "api-gateway",
      name: "API Gateway",
      healthUrl: `${gatewayBase}/actuator/health`,
      infoUrl: `${gatewayBase}/actuator/info`,
    }),
    probeEndpoint({
      id: "discovery-server",
      name: "Discovery Server (Eureka)",
      healthUrl: `${discoveryBase}/actuator/health`,
      infoUrl: `${discoveryBase}/actuator/info`,
    }),
    probeEndpoint({
      id: "asset-service",
      name: "Asset Service",
      healthUrl: `${assetBase}/actuator/health`,
      infoUrl: `${assetBase}/actuator/info`,
    }),
    probeEndpoint({
      id: "maintenance-service",
      name: "Maintenance Service",
      healthUrl: `${maintenanceBase}/actuator/health`,
      infoUrl: `${maintenanceBase}/actuator/info`,
    }),
    probeEndpoint({
      id: "reporting-service",
      name: "Reporting Service",
      healthUrl: `${reportingBase}/actuator/health`,
      infoUrl: `${reportingBase}/actuator/info`,
    }),
    probeEndpoint({
      id: "keycloak",
      name: "Keycloak Identity Provider",
      healthUrl: `${env.keycloakIssuerUrl}/.well-known/openid-configuration`,
      expectJsonHealth: false,
    }),
  ]);

  const payload: SystemInformationPayload = {
    applicationName: "Asset-ERP Web Platform",
    frontendVersion: packageJson.version,
    keycloakRealm: env.keycloakRealm,
    checkedAt: new Date().toISOString(),
    services,
  };

  return NextResponse.json(payload, { status: 200 });
}
