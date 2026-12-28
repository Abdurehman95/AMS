# Assetra — Monitoring & Observability (Prometheus + Grafana)

Local and production-ready metrics monitoring stack for the **Assetra Integrated Fixed Asset and Workshop Management System**.

## 1. Architecture

```text
Spring Boot Services (asset-erp_asset-erp network)
  ├─ discovery-server:8761    /actuator/prometheus  (127.0.0.1-only Eureka)
  ├─ api-gateway:8080         /actuator/prometheus  (Bearer scrape token protected)
  ├─ asset-service:8081       /actuator/prometheus  (Bearer scrape token protected)
  ├─ maintenance-service:8082 /actuator/prometheus  (Bearer scrape token protected)
  └─ reporting-service:8083   /actuator/prometheus  (Bearer scrape token protected)
               ▲
               │ scrape every 15s (credentials_file)
         prometheus:9090 (127.0.0.1:9090)
               ▲
               │ provisioned datasource (uid: assetra-prometheus)
           grafana:3000  (127.0.0.1:3001)
```

- **Actuator health** (`/actuator/health`) remains public with `show-details: never`.
- **Actuator info** (`/actuator/info`) requires a valid Keycloak JWT on protected services.
- **Actuator Prometheus** (`/actuator/prometheus`) is isolated behind an `@Order(1)` Spring Security chain verifying `PROMETHEUS_SCRAPE_TOKEN` via constant-time `Authorization: Bearer` comparison (and fails closed in `prod` if unset).
- Both Prometheus and Grafana bind strictly to `127.0.0.1` so monitoring UIs are never exposed publicly by default.

## 2. Folder Structure

```text
monitoring/
├── .env.example
├── docker-compose.yml
├── prometheus/
│   ├── prometheus.yml
│   └── scrape-token.example
├── grafana/
│   └── provisioning/
│       ├── datasources/
│       │   └── prometheus.yml
│       └── dashboards/
│           ├── dashboards.yml
│           └── json/
│               ├── assetra-system-overview.json
│               ├── assetra-api-gateway.json
│               ├── assetra-asset-service.json
│               ├── assetra-workshop-service.json
│               └── assetra-infrastructure.json
└── README.md
```

## 3. Technologies Used

| Component | Image / Library | Role |
|---|---|---|
| Grafana | `grafana/grafana:11.6.0` | Dashboards & visualization |
| Prometheus | `prom/prometheus:v3.2.1` | Metrics scraping & time-series storage (15d retention) |
| Spring Boot Actuator | Spring Boot `4.2.0` | `/actuator/health`, `/actuator/info`, `/actuator/prometheus` |
| Micrometer | `micrometer-registry-prometheus` | JVM, CPU, HTTP, and HikariCP metrics instrumentation |
| Docker Compose | Compose v2 | External attachment to `asset-erp_asset-erp` network |

## 4. Required Environment Variables

### `monitoring/.env` (copy from `monitoring/.env.example`, gitignored)
- `GRAFANA_ADMIN_USER` (default: `admin`)
- `GRAFANA_ADMIN_PASSWORD` (required, strong password)
- `GRAFANA_PORT` (default: `3001`)
- `PROMETHEUS_PORT` (default: `9090`)
- `ASSETRA_DOCKER_NETWORK` (default: `asset-erp_asset-erp`)

### Scrape Token (gitignored)
1. Generate a random token: `openssl rand -hex 24`
2. Save it as `monitoring/prometheus/scrape-token` (single line, no trailing text).
3. Add `PROMETHEUS_SCRAPE_TOKEN=<same token>` to the root `.env` file.

## 5. Starting & Stopping Monitoring

### Prerequisites
Ensure the main Assetra Docker stack is running so the `asset-erp_asset-erp` network exists:
```powershell
docker compose up -d
```

### Start Monitoring
```powershell
docker compose -f monitoring/docker-compose.yml --env-file monitoring/.env up -d
```

### Stop Monitoring (preserves volumes & data)
```powershell
docker compose -f monitoring/docker-compose.yml --env-file monitoring/.env down
```

### Check Status & Logs
```powershell
docker compose -f monitoring/docker-compose.yml --env-file monitoring/.env ps
docker compose -f monitoring/docker-compose.yml --env-file monitoring/.env logs -f prometheus grafana
```

## 6. Access URLs

- **Grafana:** `http://127.0.0.1:3001` (Folder: **Assetra**)
- **Prometheus:** `http://127.0.0.1:9090` (Targets: `http://127.0.0.1:9090/targets`)

## 7. Provisioned Dashboards

1. **Assetra — System Overview:** running services, availability, total HTTP requests, error rate, average latency, CPU, JVM heap, scrape status table.
2. **Assetra — API Gateway Monitoring:** status, total requests, 4xx/5xx counts & rates, avg & p95 latency, CPU.
3. **Assetra — Asset Service Monitoring:** status, request volume & status breakdown, avg & p95 latency, error rate, active DB connections, JVM heap & CPU.
4. **Assetra — Workshop Service Monitoring (`maintenance-service`):** status, request volume & status breakdown, avg & p95 latency, error rate, active DB connections, JVM heap & CPU.
5. **Assetra — Infrastructure & Database Pools:** service availability, process uptime, CPU, JVM memory committed/used, HikariCP PostgreSQL pool (`active`, `idle`, `pending`), live JVM threads.

All dashboard JSON files under `monitoring/grafana/provisioning/dashboards/json/` are auto-loaded on startup and persisted in the `grafana_data` volume.

## 8. Troubleshooting

- **Target shows `DOWN` with `401 Unauthorized`:** Verify `monitoring/prometheus/scrape-token` matches `PROMETHEUS_SCRAPE_TOKEN` in root `.env`, then restart the affected backend container and reload Prometheus (`POST http://127.0.0.1:9090/-/reload`).
- **Network `asset-erp_asset-erp` not found:** Start the root stack first (`docker compose up -d`) or override `ASSETRA_DOCKER_NETWORK` in `monitoring/.env`.
- **Empty graphs right after startup:** Wait 30–60 seconds for 2–4 scrape intervals (15s each) and generate a few API requests (e.g., `/actuator/health` or authenticated dashboard loads).
- **Port conflict on `3001` or `9090`:** Change `GRAFANA_PORT` or `PROMETHEUS_PORT` in `monitoring/.env`.

## 9. Extending for Production & Future Phases

- Terminate TLS behind a reverse proxy (never expose Prometheus/Grafana without HTTPS & authentication).
- Run backend services with `SPRING_PROFILES_ACTIVE=prod` (`require-scrape-token: true`, Swagger disabled).
- Future phases cleanly supported without redesigning this stack:
  - **Grafana Loki** for centralized structured logs (using existing `X-Correlation-ID` MDC keys).
  - **OpenTelemetry + Grafana Tempo** for distributed tracing.
  - **Grafana Alerting** on `up == 0`, 5xx error spikes, or HikariCP pool exhaustion.
  - **cAdvisor / `postgres_exporter`** for host-level Docker & PostgreSQL engine metrics.
  - **Custom Micrometer business counters** (asset transfers, maintenance requests, completed work orders).

