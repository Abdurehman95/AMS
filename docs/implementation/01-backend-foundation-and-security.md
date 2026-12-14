# 01 - Backend Foundation and Security (Phase 1)

**Project:** Integrated Fixed Asset and Workshop Management System (Asset-ERP)  
**Scope:** Backend infrastructure, architecture, and security only.  
**Outcome:** A running, secured microservices foundation ready for business-domain implementation.

## Table of contents
- [0. Overview](#0-overview)
- [1. Architecture](#1-architecture)
- [2. Project structure](#2-project-structure)
- [3. Spring Boot configuration](#3-spring-boot-configuration)
- [4. Common components](#4-common-components)
- [5. PostgreSQL](#5-postgresql)
- [6. Flyway](#6-flyway)
- [7. Eureka](#7-eureka)
- [8. API Gateway](#8-api-gateway)
- [9. Keycloak](#9-keycloak)
- [10. Spring Security](#10-spring-security)
- [11. OpenAPI](#11-openapi)
- [12. Docker](#12-docker)
- [13. Testing](#13-testing)
- [14. Implementation checklist](#14-implementation-checklist)
- [15. Hand-off to Phase 2](#15-hand-off-to-phase-2)
- [16. Risks and assumptions](#16-risks-and-assumptions)

---

## 0. Overview

### 0.1 Purpose and boundaries

This phase establishes the technical foundation before implementing asset registration, receiving, assignment, transfers, maintenance, disposal, or reporting workflows.

| Included | Excluded |
|---|---|
| Maven multi-module structure | Frontend / Next.js |
| Spring Boot service skeletons | Business entities and business endpoints |
| Spring Cloud Gateway | Asset and maintenance workflows |
| Netflix Eureka | Disposal and reporting logic |
| Keycloak and JWT security | CI/CD and deployment automation |
| PostgreSQL and Flyway | Production hosting |
| Common errors, validation, logging, auditing | Mobile application |

### 0.2 Prerequisites

| Tool | Requirement |
|---|---|
| JDK | Java 24 |
| Maven | Maven 3.9+; commit Maven Wrapper |
| Docker | Docker Desktop with Compose v2 |
| Git | Current stable release |
| IDE | Visual Studio Code or IntelliJ IDEA |

Verify: `java -version`, `./mvnw -version`, `docker --version`, `docker compose version`. On Windows PowerShell use `.\mvnw.cmd`.

### 0.3 Fixed stack

Java 24; Spring Boot 4.2.0; Spring Cloud 2026.0.0; Spring Cloud Gateway; Netflix Eureka; PostgreSQL 16; Spring Data JPA/Hibernate; Flyway; Keycloak OIDC/JWT; Spring Security OAuth2 Resource Server; springdoc-openapi; Docker/Compose; Maven; JUnit/Mockito; Spring Boot Test; Testcontainers.

Use the Spring Boot and Spring Cloud BOMs. Do not manually override Spring Framework, Reactor, Netty, or Hibernate versions without a documented compatibility reason.

### 0.4 Assumptions and version risks

- One Maven multi-module repository is used.
- Base Java package: `com.asseterp`.
- Three business service skeletons are created: `asset-service`, `maintenance-service`, and `reporting-service`.
- Keycloak owns credentials and issues tokens; application databases never store passwords.
- Each service owns its database and Flyway history.
- Java 24, Boot 4.2.0, and Cloud 2026.0.0 are retained as requested. They are recent versions; verify the exact Spring Cloud artifacts, springdoc release, Flyway PostgreSQL module, Testcontainers release, and Keycloak configuration against their compatibility matrices before implementation. If a dependency is not compatible, document the blocker and use the nearest supported release rather than forcing transitive versions.
- The supplied SRS was not included with this prompt. This foundation therefore follows the Asset-ERP scope and actors already defined for the project; business-specific rules must be confirmed against the approved SRS in Phase 2.

### 0.5 Glossary

| Term | Meaning |
|---|---|
| Resource server | Service that validates JWTs and protects APIs |
| Realm | Keycloak security boundary for users, clients, and roles |
| Eureka | Service registry and discovery mechanism |
| Gateway | Central API routing entry point |
| Database-per-service | Each service owns and accesses only its database |
| Flyway | Versioned database migration tool |
| Correlation ID | Identifier connecting log events for one request |

## 1. Architecture

### 1.1 Component diagram

```mermaid
flowchart TB
  Client[API client / future frontend]
  KC[Keycloak - OIDC issuer]
  GW[API Gateway]
  EU[Eureka Discovery Server]
  subgraph Backend[Spring Boot resource servers]
    AS[Asset Service]
    MS[Maintenance Service]
    RS[Reporting Service]
  end
  subgraph PG[PostgreSQL 16]
    ADB[(asset_db)]
    MDB[(maintenance_db)]
    RDB[(reporting_db)]
  end
  Client -->|Get token| KC
  Client -->|Bearer JWT /api/v1| GW
  GW --> EU
  GW --> AS
  GW --> MS
  GW --> RS
  AS -->|Validate JWT via issuer/JWKS| KC
  MS -->|Validate JWT via issuer/JWKS| KC
  RS -->|Validate JWT via issuer/JWKS| KC
  AS --> ADB
  MS --> MDB
  RS --> RDB
  AS -. register .-> EU
  MS -. register .-> EU
  RS -. register .-> EU
  GW -. register .-> EU
```

Rules:
1. Each service validates JWTs itself and applies its own authorization.
2. The gateway routes and applies gateway filters; it contains no business logic.
3. Eureka performs discovery only, never authentication.
4. No cross-service foreign keys, database credentials, or direct database access.
5. Public APIs use `/api/v1/...` and enter through the gateway.

### 1.2 Ports and hostnames

| Component | Host port | Docker hostname | Container port |
|---|---:|---|---:|
| Gateway | 8080 | `api-gateway` | 8080 |
| Eureka | 8761 | `discovery-server` | 8761 |
| Asset Service | 8081 | `asset-service` | 8081 |
| Maintenance Service | 8082 | `maintenance-service` | 8082 |
| Reporting Service | 8083 | `reporting-service` | 8083 |
| PostgreSQL | 5432 | `postgres` | 5432 |
| Keycloak | 8180 | `keycloak` | 8080 |

The local issuer example is `http://localhost:8180/realms/asset-erp`. In Docker, services resolve Keycloak using its Docker hostname. JWT `iss` must exactly match the configured issuer; test host/container networking carefully.

### 1.3 Request sequence

```mermaid
sequenceDiagram
  participant C as Client
  participant K as Keycloak
  participant G as Gateway
  participant E as Eureka
  participant S as Asset Service
  C->>K: OIDC authentication
  K-->>C: Signed access token
  C->>G: Request + Bearer JWT
  G->>G: Validate gateway security policy
  G->>E: Resolve ASSET-SERVICE
  E-->>G: Service instance
  G->>S: Forward request and Authorization header
  S->>S: Validate JWT, issuer, expiry, roles
  S-->>G: Response
  G-->>C: Response
```

## 2. Project structure

### 2.1 Maven multi-module layout

```text
asset-erp-backend/
├── pom.xml
├── mvnw
├── mvnw.cmd
├── .mvn/wrapper/
├── .gitignore
├── .env.example
├── compose.yaml
├── docker/
│   ├── postgres/init/01-create-databases.sql
│   └── keycloak/asset-erp-realm.json
├── common-lib/
│   ├── pom.xml
│   └── src/main/java/com/asseterp/common/
│       ├── api/ error/ logging/ pagination/
│       ├── persistence/ security/
├── discovery-server/
│   ├── pom.xml
│   └── src/main/java/com/asseterp/discovery/
└── services/
    ├── asset-service/
    ├── maintenance-service/
    └── reporting-service/
```

Each service contains its own `src/main/resources/application.yml` and `db/migration/` directory. `common-lib` contains technical utilities only, never business entities.

### 2.2 Parent POM

Root `pom.xml`:

```xml
<project xmlns="http://maven.apache.org/POM/4.0.0"
 xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
 xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
 <modelVersion>4.0.0</modelVersion>
 <groupId>com.asseterp</groupId>
 <artifactId>asset-erp-backend</artifactId>
 <version>0.1.0-SNAPSHOT</version>
 <packaging>pom</packaging>
 <modules>
  <module>common-lib</module>
  <module>discovery-server</module>
  <module>api-gateway</module>
  <module>services/asset-service</module>
  <module>services/maintenance-service</module>
  <module>services/reporting-service</module>
 </modules>
 <properties>
  <java.version>24</java.version>
  <maven.compiler.release>24</maven.compiler.release>
  <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
  <spring-boot.version>4.2.0</spring-boot.version>
  <spring-cloud.version>2026.0.0</spring-cloud.version>
  <springdoc.version>SET_COMPATIBLE_VERSION</springdoc.version>
  <testcontainers.version>SET_COMPATIBLE_VERSION</testcontainers.version>
 </properties>
 <dependencyManagement>
  <dependencies>
   <dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-dependencies</artifactId>
    <version>${spring-boot.version}</version>
    <type>pom</type><scope>import</scope>
   </dependency>
   <dependency>
    <groupId>org.springframework.cloud</groupId>
    <artifactId>spring-cloud-dependencies</artifactId>
    <version>${spring-cloud.version}</version>
    <type>pom</type><scope>import</scope>
   </dependency>
   <dependency>
    <groupId>com.asseterp</groupId>
    <artifactId>common-lib</artifactId>
    <version>${project.version}</version>
   </dependency>
  </dependencies>
 </dependencyManagement>
 <build>
  <pluginManagement>
   <plugins>
    <plugin>
     <groupId>org.apache.maven.plugins</groupId>
     <artifactId>maven-compiler-plugin</artifactId>
     <version>3.14.1</version>
     <configuration><release>24</release><parameters>true</parameters></configuration>
    </plugin>
    <plugin>
     <groupId>org.springframework.boot</groupId>
     <artifactId>spring-boot-maven-plugin</artifactId>
     <version>${spring-boot.version}</version>
    </plugin>
   </plugins>
  </pluginManagement>
 </build>
</project>
```

Before building, replace the two `SET_COMPATIBLE_VERSION` values with verified releases. Do not leave them unresolved.

### 2.3 Module dependencies

`common-lib` should include validation, JPA auditing APIs, Spring Security core, and Spring Boot test. `discovery-server` requires `spring-cloud-starter-netflix-eureka-server` and Actuator. `api-gateway` requires the Spring Cloud Gateway WebFlux starter, Eureka client, OAuth2 resource server, and Actuator.

Each business service requires:
- `common-lib`;
- Spring MVC, Spring Data JPA, OAuth2 Resource Server, and Actuator starters;
- Flyway core and `flyway-database-postgresql`;
- PostgreSQL JDBC driver;
- springdoc WebMVC UI starter;
- Eureka client;
- Spring Boot Test and Testcontainers JUnit/PostgreSQL modules.

Use Boot/Cloud BOM-managed versions wherever available. Gateway is reactive; business services use MVC. Do not mix MVC gateway dependencies into the gateway module.

### 2.4 Package and naming conventions

| Module | Package root |
|---|---|
| Discovery | `com.asseterp.discovery` |
| Gateway | `com.asseterp.gateway` |
| Shared library | `com.asseterp.common` |
| Asset | `com.asseterp.asset` |
| Maintenance | `com.asseterp.maintenance` |
| Reporting | `com.asseterp.reporting` |

Java packages are lowercase; classes use `PascalCase`; fields/methods use `camelCase`; modules use `kebab-case`; database identifiers use `snake_case`.

### 2.5 Git ignore and environment

`.gitignore`:

```gitignore
target/
**/target/
.idea/
.vscode/
*.iml
*.log
logs/
.env
.env.*
!.env.example
```

`.env.example`:

```dotenv
POSTGRES_USER=asset_erp_admin
POSTGRES_PASSWORD=CHANGE_ME_LOCAL
ASSET_DB_PASSWORD=CHANGE_ME_LOCAL
MAINTENANCE_DB_PASSWORD=CHANGE_ME_LOCAL
REPORTING_DB_PASSWORD=CHANGE_ME_LOCAL
KEYCLOAK_DB_PASSWORD=CHANGE_ME_LOCAL
KEYCLOAK_ADMIN=admin
KEYCLOAK_ADMIN_PASSWORD=CHANGE_ME_LOCAL
```

Copy to `.env` locally, replace placeholders, and never commit `.env`. Production secrets require a proper secret-management mechanism.

## 3. Spring Boot configuration

### 3.1 Standard application.yml

Use `local`, `docker`, and `test` profiles. Example for Asset Service:

```yaml
server:
  port: ${SERVER_PORT:8081}
  shutdown: graceful
spring:
  application:
    name: asset-service
  datasource:
    url: ${DB_URL:jdbc:postgresql://localhost:5432/asset_db}
    username: ${DB_USERNAME:asset_service_user}
    password: ${DB_PASSWORD:CHANGE_ME_LOCAL}
    hikari:
      maximum-pool-size: ${DB_POOL_MAX:10}
      minimum-idle: 2
  jpa:
    open-in-view: false
    hibernate:
      ddl-auto: validate
    properties:
      hibernate:
        jdbc:
          time_zone: UTC
  flyway:
    enabled: true
    locations: classpath:db/migration
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: ${KEYCLOAK_ISSUER_URI:http://localhost:8180/realms/asset-erp}
eureka:
  client:
    service-url:
      defaultZone: ${EUREKA_URL:http://localhost:8761/eureka/}
  instance:
    prefer-ip-address: true
management:
  endpoints:
    web:
      exposure:
        include: health,info
  endpoint:
    health:
      probes:
        enabled: true
springdoc:
  api-docs.path: /v3/api-docs
  swagger-ui.path: /swagger-ui.html
```

For other services, change application name, port, database, and credentials. Docker profile uses `postgres`, `keycloak`, and `discovery-server` hostnames. Test profile uses Testcontainers. Do not put real secrets in YAML.

### 3.2 Service skeleton

```java
package com.asseterp.asset;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;

@SpringBootApplication
@EnableMethodSecurity
@EnableJpaAuditing
public class AssetServiceApplication {
    public static void main(String[] args) {
        SpringApplication.run(AssetServiceApplication.class, args);
    }
}
```

Create equivalent main classes in the maintenance and reporting packages.

Temporary protected endpoint:

```java
package com.asseterp.asset.api;

import java.util.Map;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/internal/foundation")
public class FoundationController {
    @GetMapping("/status")
    @PreAuthorize("hasAnyRole('SYSTEM_ADMIN','ASSET_OFFICER','AUDITOR')")
    public Map<String, String> status() {
        return Map.of("service", "asset-service", "status", "FOUNDATION_READY");
    }
}
```

This endpoint exists only to verify security and routing. It is not an asset business endpoint.

## 4. Common components

### 4.1 Success response

```java
package com.asseterp.common.api;
import java.time.Instant;

public record ApiResponse<T>(
    boolean success, String message, T data,
    Instant timestamp, String correlationId
) {
    public static <T> ApiResponse<T> ok(String message, T data, String id) {
        return new ApiResponse<>(true, message, data, Instant.now(), id);
    }
}
```

Do not wrap Actuator health or OpenAPI documents.

### 4.2 Error response and catalogue

Use Spring `ProblemDetail` with stable extensions `errorCode` and `correlationId`. Never expose stack traces, SQL, tokens, or internal class names.

| Error code | HTTP | Meaning |
|---|---:|---|
| `VALIDATION_ERROR` | 400 | Invalid request fields |
| `UNAUTHENTICATED` | 401 | Missing/invalid/expired token |
| `ACCESS_DENIED` | 403 | Insufficient authority |
| `RESOURCE_NOT_FOUND` | 404 | Resource absent |
| `RESOURCE_CONFLICT` | 409 | State conflict |
| `INTERNAL_ERROR` | 500 | Unexpected server error |
| `SERVICE_UNAVAILABLE` | 503 | Dependency unavailable |

### 4.3 Global exception handling

Implement `@RestControllerAdvice` in `common-lib` for validation, not-found, conflict, and unexpected application errors. Authentication and authorization errors happen in the security filter chain; handle them using `AuthenticationEntryPoint` and `AccessDeniedHandler`.

Example pattern:

```java
@RestControllerAdvice
public class GlobalExceptionHandler {
    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail validation(MethodArgumentNotValidException ex) {
        ProblemDetail p = ProblemDetail.forStatus(400);
        p.setTitle("Validation failed");
        p.setDetail("One or more request fields are invalid.");
        p.setProperty("errorCode", "VALIDATION_ERROR");
        return p;
    }

    @ExceptionHandler(Exception.class)
    ProblemDetail unexpected(Exception ex) {
        // Log full exception internally with correlation ID.
        ProblemDetail p = ProblemDetail.forStatus(500);
        p.setTitle("Internal server error");
        p.setDetail("An unexpected error occurred.");
        p.setProperty("errorCode", "INTERNAL_ERROR");
        return p;
    }
}
```

Complete the implementation with request path, correlation ID, validation field details, and explicit handlers for the shared custom exception types. Do not return `ex.getMessage()` for unexpected exceptions.

### 4.4 Validation, pagination, logging

Use Jakarta Bean Validation on request DTOs and `@Valid` in controllers. Example: `record ExampleRequest(@NotBlank @Size(max=80) String name) {}`.

Define a shared `PageResponse<T>` containing `content`, `page`, `size`, `totalElements`, `totalPages`, `first`, and `last`. Enforce `page >= 0`, `1 <= size <= 100`, and an allow-list of sort fields. Never pass client-provided SQL fragments to repositories.

Add a servlet filter that accepts a valid `X-Correlation-ID` or generates a UUID, places it in MDC, returns it in the response header, and clears MDC in `finally`. Add authenticated JWT subject to logs as `userId` after authentication. Never log passwords, bearer tokens, refresh tokens, or authorization headers.

### 4.5 Auditing base entity

```java
@MappedSuperclass
@EntityListeners(AuditingEntityListener.class)
public abstract class AuditableEntity {
    @CreatedDate
    @Column(name="created_at", nullable=false, updatable=false)
    private Instant createdAt;
    @LastModifiedDate
    @Column(name="updated_at")
    private Instant updatedAt;
    @CreatedBy
    @Column(name="created_by", updatable=false, length=100)
    private String createdBy;
    @LastModifiedBy
    @Column(name="updated_by", length=100)
    private String updatedBy;
}
```

Provide `AuditorAware<String>` reading the validated JWT `sub` claim. Use a documented service identity for background jobs. Never use a mutable display name as the immutable audit identity.

## 5. PostgreSQL

### 5.1 Database ownership

| Service | Database | Owner |
|---|---|---|
| Asset | `asset_db` | `asset_service_user` |
| Maintenance | `maintenance_db` | `maintenance_service_user` |
| Reporting | `reporting_db` | `reporting_service_user` |
| Keycloak | `keycloak_db` | `keycloak_user` |

One PostgreSQL 16 server may host all four databases locally. Each service receives credentials only for its own database. Cross-service data is exchanged through APIs/contracts, never direct SQL access or cross-service foreign keys.

### 5.2 Initialization SQL

The following illustrates the database/user ownership model. In the actual bootstrap script, inject passwords securely from environment variables; do not commit real passwords.

```sql
CREATE USER asset_service_user WITH PASSWORD 'REPLACE_FROM_ENV';
CREATE USER maintenance_service_user WITH PASSWORD 'REPLACE_FROM_ENV';
CREATE USER reporting_service_user WITH PASSWORD 'REPLACE_FROM_ENV';
CREATE USER keycloak_user WITH PASSWORD 'REPLACE_FROM_ENV';

CREATE DATABASE asset_db OWNER asset_service_user;
CREATE DATABASE maintenance_db OWNER maintenance_service_user;
CREATE DATABASE reporting_db OWNER reporting_service_user;
CREATE DATABASE keycloak_db OWNER keycloak_user;

REVOKE ALL ON DATABASE asset_db FROM PUBLIC;
REVOKE ALL ON DATABASE maintenance_db FROM PUBLIC;
REVOKE ALL ON DATABASE reporting_db FROM PUBLIC;
REVOKE ALL ON DATABASE keycloak_db FROM PUBLIC;
```

The official Postgres initialization scripts run only when the data directory is first initialized. If bootstrap scripts change, use a fresh disposable development volume; do not delete a volume containing data you need.

### 5.3 JPA rules

- Set `ddl-auto: validate`; Flyway owns schema changes.
- Set `open-in-view: false`.
- Use UTC timestamps.
- Use explicit database constraints and indexes in migrations.
- Use exact numeric types for future monetary/quantity fields; never floating-point money.
- Tune Hikari pool size after measuring and ensure aggregate pools fit PostgreSQL connection capacity.

## 6. Flyway

### 6.1 Migration layout

Each service owns its folder and history:

```text
services/asset-service/src/main/resources/db/migration/
services/maintenance-service/src/main/resources/db/migration/
services/reporting-service/src/main/resources/db/migration/
```

Use names such as `V1__create_service_baseline.sql`, `V2__add_user_accounts.sql`.

### 6.2 Baseline migration

Phase 1 creates no business tables. A minimal baseline may be:

```sql
CREATE SCHEMA IF NOT EXISTS public;
COMMENT ON SCHEMA public IS 'Asset-ERP service-owned schema';
```

Do not create `assets`, `maintenance_requests`, `disposal_records`, or report business tables in this phase.

### 6.3 User identity mapping

Do not create `user_accounts` in every service. Create a local mapping only in the service that has a concrete ownership requirement. If Asset Service owns it, a later migration may create:

```sql
CREATE TABLE user_accounts (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    keycloak_subject_id VARCHAR(100) NOT NULL UNIQUE,
    username VARCHAR(100) NOT NULL,
    full_name VARCHAR(200),
    email VARCHAR(254),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ,
    created_by VARCHAR(100),
    updated_by VARCHAR(100)
);
```

There is intentionally no password column. Do not add the table until the owning service needs it.

### 6.4 Migration rules and verification

Never edit an applied migration. Add a new versioned migration for schema changes. Use repeatable migrations only for suitable objects such as views/functions. Test clean database creation and upgrade paths.

```bash
docker compose up -d postgres
./mvnw -pl services/asset-service -am test
```

Expected: Flyway applies the baseline and records it in `flyway_schema_history`. Verify with:

```bash
docker compose exec postgres psql -U asset_service_user -d asset_db \
  -c "SELECT installed_rank, version, description, success FROM flyway_schema_history;"
```

## 7. Eureka

### 7.1 Server

```java
@SpringBootApplication
@EnableEurekaServer
public class DiscoveryServerApplication {
    public static void main(String[] args) {
        SpringApplication.run(DiscoveryServerApplication.class, args);
    }
}
```

`application.yml`:

```yaml
server:
  port: 8761
spring:
  application:
    name: discovery-server
eureka:
  client:
    register-with-eureka: false
    fetch-registry: false
    service-url:
      defaultZone: http://localhost:8761/eureka/
management:
  endpoints:
    web:
      exposure:
        include: health,info
```

### 7.2 Client registration

In each service and the gateway:

```yaml
eureka:
  client:
    register-with-eureka: true
    fetch-registry: true
    service-url:
      defaultZone: ${EUREKA_URL:http://localhost:8761/eureka/}
  instance:
    prefer-ip-address: true
```

### 7.3 Verification

Open `http://localhost:8761`. Once started, the dashboard should list `API-GATEWAY`, `ASSET-SERVICE`, `MAINTENANCE-SERVICE`, and `REPORTING-SERVICE`. Eureka performs discovery only and must not be treated as an authentication system.

## 8. API Gateway

### 8.1 Routes

Use Spring Cloud Gateway with Eureka load-balanced service IDs. Example:

```yaml
server:
  port: 8080
spring:
  application:
    name: api-gateway
  cloud:
    gateway:
      routes:
        - id: asset-service
          uri: lb://ASSET-SERVICE
          predicates:
            - Path=/api/v1/assets/**
        - id: maintenance-service
          uri: lb://MAINTENANCE-SERVICE
          predicates:
            - Path=/api/v1/maintenance/**
        - id: reporting-service
          uri: lb://REPORTING-SERVICE
          predicates:
            - Path=/api/v1/reports/**
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: ${KEYCLOAK_ISSUER_URI:http://localhost:8180/realms/asset-erp}
eureka:
  client:
    service-url:
      defaultZone: ${EUREKA_URL:http://localhost:8761/eureka/}
```

Choose one path convention: either retain the complete `/api/v1/...` prefix in downstream controllers or strip it at the gateway. Do not combine the two accidentally. Document and test the chosen convention.

### 8.2 Security and filters

Configure the gateway as a resource server, preserve the Authorization header, propagate correlation IDs, and return consistent ProblemDetail-style errors. Downstream services must independently validate JWTs. Configure CORS only for explicit trusted origins; do not use wildcard origins with credentials. The frontend is outside this phase, so do not invent production origins.

### 8.3 OpenAPI aggregation

The gateway may provide a convenience Swagger UI linking to each service's OpenAPI document. Each service remains the owner of its API contract. Do not expose internal actuator endpoints or invent a combined business API.

## 9. Keycloak

### 9.1 Realm and roles

Create realm `asset-erp` and realm roles:

`SYSTEM_ADMIN`, `STORE_OFFICER`, `ASSET_OFFICER`, `DEPARTMENT_CUSTODIAN`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`.

Create a public OIDC client for a future browser frontend using Authorization Code + PKCE. Use a separate confidential client only for an actual machine-to-machine use case. Do not enable password-grant authentication for the browser application.

### 9.2 Importable realm template

Development template only; validate the JSON against the pinned Keycloak release. Do not add production credentials.

```json
{
  "realm": "asset-erp",
  "enabled": true,
  "displayName": "Asset-ERP",
  "roles": {
    "realm": [
      {"name": "SYSTEM_ADMIN"},
      {"name": "STORE_OFFICER"},
      {"name": "ASSET_OFFICER"},
      {"name": "DEPARTMENT_CUSTODIAN"},
      {"name": "WORKSHOP_TECHNICIAN"},
      {"name": "AUTHORIZED_MANAGER"},
      {"name": "AUDITOR"}
    ]
  },
  "clients": [
    {
      "clientId": "asset-erp-web",
      "enabled": true,
      "protocol": "openid-connect",
      "publicClient": true,
      "standardFlowEnabled": true,
      "directAccessGrantsEnabled": false,
      "implicitFlowEnabled": false,
      "redirectUris": ["http://localhost:3000/*"],
      "webOrigins": ["http://localhost:3000"]
    }
  ],
  "users": []
}
```

### 9.3 JWT claims and flow

Require `iss`, `sub`, `exp`, and realm role claims under `realm_access.roles`. `sub` is the immutable Keycloak subject. Map role strings to Spring authorities prefixed with `ROLE_`. Never trust a role or user ID supplied in a request body or arbitrary header.

```mermaid
sequenceDiagram
  participant User
  participant Keycloak
  participant Service
  User->>Keycloak: OIDC authentication
  Keycloak-->>User: Signed access token
  User->>Service: Request with Bearer JWT
  Service->>Service: Verify signature, issuer, expiry
  Service->>Service: Map roles and authorize
  Service-->>User: 200, 401, or 403
```

No service handles passwords or implements its own login endpoint. No service-to-service business call is required in Phase 1. Later machine calls must use a dedicated client-credentials identity with least privilege.

## 10. Spring Security

### 10.1 Realm role converter

```java
public class KeycloakRealmRoleConverter
        implements Converter<Jwt, AbstractAuthenticationToken> {
    @Override
    public AbstractAuthenticationToken convert(Jwt jwt) {
        Object claim = jwt.getClaims().get("realm_access");
        if (!(claim instanceof Map<?, ?> realmAccess)
                || !(realmAccess.get("roles") instanceof Collection<?> roles)) {
            return new JwtAuthenticationToken(jwt, List.of());
        }
        List<GrantedAuthority> authorities = roles.stream()
            .filter(String.class::isInstance)
            .map(String.class::cast)
            .map(role -> new SimpleGrantedAuthority("ROLE_" + role))
            .map(GrantedAuthority.class::cast)
            .toList();
        return new JwtAuthenticationToken(jwt, authorities, jwt.getSubject());
    }
}
```

### 10.2 Resource server configuration

```java
@Configuration
@EnableMethodSecurity
public class SecurityConfiguration {
    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(new KeycloakRealmRoleConverter());

        return http
            .csrf(AbstractHttpConfigurer::disable)
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/actuator/health", "/actuator/health/**",
                    "/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
                .anyRequest().authenticated())
            .oauth2ResourceServer(oauth -> oauth
                .jwt(jwt -> jwt.jwtAuthenticationConverter(converter)))
            .build();
    }
}
```

Disabling CSRF is appropriate for a stateless bearer-token API, not a cookie-authenticated browser session. Revisit if the authentication model changes. Restrict Swagger in production if it reveals internal API details.

### 10.3 Initial role matrix

| Role | Foundation endpoint | Future business access direction |
|---|---|---|
| SYSTEM_ADMIN | Allowed | Administrative scope |
| STORE_OFFICER | Authenticated | Receiving/store operations |
| ASSET_OFFICER | Allowed | Asset register/assignment |
| DEPARTMENT_CUSTODIAN | Authenticated | Assigned assets and issue reporting |
| WORKSHOP_TECHNICIAN | Authenticated | Inspection and maintenance work |
| AUTHORIZED_MANAGER | Authenticated | Approval scope |
| AUDITOR | Allowed | Read-only audit scope |

This is an initial direction, not a complete permission model. Define precise endpoint permissions with the business stories.

### 10.4 Identity and access-denied behavior

Return 401 for missing/invalid tokens and 403 for valid identities lacking permission. Both responses use the common error model and correlation ID. Read identity from the validated JWT `sub`. If local user metadata is needed, provision it in the owning service; never store passwords.

## 11. OpenAPI

Each service exposes `/v3/api-docs` and `/swagger-ui.html` in local development. Configure title, description, version, tags, request/response DTO examples, and HTTP Bearer JWT security scheme. Document validation and standard error responses (400, 401, 403, 404, 409, 500). Use a springdoc release verified for the selected Spring Boot 4 version. Do not expose JPA entities as public API models.

## 12. Docker

### 12.1 Multi-stage Dockerfile

Example for Asset Service (build context is repository root):

```dockerfile
FROM eclipse-temurin:24-jdk AS build
WORKDIR /workspace
COPY . .
RUN ./mvnw -B -pl services/asset-service -am clean package -DskipTests

FROM eclipse-temurin:24-jre
WORKDIR /app
RUN useradd --system --uid 10001 appuser
COPY --from=build /workspace/services/asset-service/target/asset-service-0.1.0-SNAPSHOT.jar app.jar
USER 10001
EXPOSE 8081
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]
```

Create equivalent Dockerfiles for gateway, Eureka, and the other two services, adjusting module paths, artifact names, and ports. Verify the JAR filename against the actual Maven build.

### 12.2 Compose foundation

This Compose skeleton shows the required services and network. Pin Keycloak to a tested version; do not use `latest` for reproducible builds.

```yaml
services:
  postgres:
    image: postgres:16
    environment:
      POSTGRES_DB: postgres
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    ports: ["5432:5432"]
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./docker/postgres/init:/docker-entrypoint-initdb.d:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER} -d postgres"]
      interval: 10s
      timeout: 5s
      retries: 10
    networks: [asset-erp]

  keycloak:
    image: quay.io/keycloak/keycloak:PINNED_VERSION
    command: ["start-dev", "--import-realm"]
    environment:
      KC_BOOTSTRAP_ADMIN_USERNAME: ${KEYCLOAK_ADMIN}
      KC_BOOTSTRAP_ADMIN_PASSWORD: ${KEYCLOAK_ADMIN_PASSWORD}
      KC_DB: postgres
      KC_DB_URL: jdbc:postgresql://postgres:5432/keycloak_db
      KC_DB_USERNAME: keycloak_user
      KC_DB_PASSWORD: ${KEYCLOAK_DB_PASSWORD}
    ports: ["8180:8080"]
    volumes:
      - ./docker/keycloak:/opt/keycloak/data/import:ro
    depends_on:
      postgres:
        condition: service_healthy
    networks: [asset-erp]

  discovery-server:
    build:
      context: .
      dockerfile: discovery-server/Dockerfile
    ports: ["8761:8761"]
    networks: [asset-erp]

  asset-service:
    build:
      context: .
      dockerfile: services/asset-service/Dockerfile
    environment:
      SPRING_PROFILES_ACTIVE: docker
      DB_URL: jdbc:postgresql://postgres:5432/asset_db
      DB_USERNAME: asset_service_user
      DB_PASSWORD: ${ASSET_DB_PASSWORD}
      KEYCLOAK_ISSUER_URI: http://keycloak:8080/realms/asset-erp
      EUREKA_URL: http://discovery-server:8761/eureka/
    depends_on:
      postgres: {condition: service_healthy}
      discovery-server: {condition: service_started}
      keycloak: {condition: service_started}
    networks: [asset-erp]

  maintenance-service:
    build:
      context: .
      dockerfile: services/maintenance-service/Dockerfile
    environment:
      SPRING_PROFILES_ACTIVE: docker
      DB_URL: jdbc:postgresql://postgres:5432/maintenance_db
      DB_USERNAME: maintenance_service_user
      DB_PASSWORD: ${MAINTENANCE_DB_PASSWORD}
      KEYCLOAK_ISSUER_URI: http://keycloak:8080/realms/asset-erp
      EUREKA_URL: http://discovery-server:8761/eureka/
    depends_on:
      postgres: {condition: service_healthy}
      discovery-server: {condition: service_started}
      keycloak: {condition: service_started}
    networks: [asset-erp]

  reporting-service:
    build:
      context: .
      dockerfile: services/reporting-service/Dockerfile
    environment:
      SPRING_PROFILES_ACTIVE: docker
      DB_URL: jdbc:postgresql://postgres:5432/reporting_db
      DB_USERNAME: reporting_service_user
      DB_PASSWORD: ${REPORTING_DB_PASSWORD}
      KEYCLOAK_ISSUER_URI: http://keycloak:8080/realms/asset-erp
      EUREKA_URL: http://discovery-server:8761/eureka/
    depends_on:
      postgres: {condition: service_healthy}
      discovery-server: {condition: service_started}
      keycloak: {condition: service_started}
    networks: [asset-erp]

  api-gateway:
    build:
      context: .
      dockerfile: api-gateway/Dockerfile
    ports: ["8080:8080"]
    environment:
      SPRING_PROFILES_ACTIVE: docker
      KEYCLOAK_ISSUER_URI: http://keycloak:8080/realms/asset-erp
      EUREKA_URL: http://discovery-server:8761/eureka/
    depends_on:
      discovery-server: {condition: service_started}
      asset-service: {condition: service_started}
      maintenance-service: {condition: service_started}
      reporting-service: {condition: service_started}
    networks: [asset-erp]

networks:
  asset-erp:
    driver: bridge
volumes:
  postgres_data:
```

The PostgreSQL init script must create the databases/users and use the same credentials passed to each service. Do not hard-code real passwords in SQL. If using the Keycloak PostgreSQL configuration above, ensure `keycloak_db` and `keycloak_user` are created before Keycloak starts. Compose `service_started` is not a readiness check; add health checks and application retry behavior before relying on startup ordering. Keycloak's development mode is for local development only.

### 12.3 Startup and troubleshooting

```bash
docker compose config
docker compose up -d postgres
docker compose up -d keycloak discovery-server
docker compose up -d asset-service maintenance-service reporting-service
docker compose up -d api-gateway
docker compose ps
docker compose logs -f asset-service
```

Expected: containers start, Flyway applies each service's baseline, Eureka lists the gateway and three services, and the gateway routes to the correct service. Check logs for database credentials, issuer mismatch, service ID, and migration errors.

## 13. Testing

### 13.1 Unit tests

Test role conversion (including absent claims), error mapping, correlation ID handling, and pagination validation using JUnit and Mockito.

### 13.2 Testcontainers integration tests

For each service:
1. Start PostgreSQL Testcontainer.
2. Inject its JDBC URL and credentials.
3. Start the Spring context.
4. Assert Flyway migration succeeds.
5. Assert Hibernate schema validation succeeds.
6. Assert no Phase 2 business tables exist.

### 13.3 Security tests

For each protected placeholder endpoint:
- no token -> 401;
- malformed/expired token -> 401;
- valid token without required role -> 403;
- valid token with required role -> 200.

Mock JWT tests verify authority mapping but do not prove real Keycloak/JWKS integration. Include a controlled OIDC integration test.

### 13.4 Manual verification

Check health and discovery:

```bash
curl -i http://localhost:8080/actuator/health
```

Obtain an access token through the configured OIDC flow, then call the secured endpoint:

```bash
curl -i -H "Authorization: Bearer <ACCESS_TOKEN>" \
  http://localhost:8080/api/v1/assets/internal/foundation/status
```

Expected: allowed role returns 200 with `FOUNDATION_READY`; no token returns 401; wrong role returns 403. Verify Eureka at `http://localhost:8761` and service Swagger UI on local service ports.

## 14. Implementation checklist

1. [ ] Create repository and root Maven parent.
2. [ ] Add Maven Wrapper and Java 24 compiler configuration.
3. [ ] Create and compile `common-lib`.
4. [ ] Create and start Eureka.
5. [ ] Create the three Spring Boot service skeletons.
6. [ ] Configure PostgreSQL 16 and isolated databases/users.
7. [ ] Add Flyway baseline per service.
8. [ ] Create Keycloak realm and roles.
9. [ ] Configure each service as a JWT resource server.
10. [ ] Implement and test Keycloak role conversion.
11. [ ] Add secured placeholder endpoints; verify 401/403/200.
12. [ ] Configure gateway routes using Eureka service IDs.
13. [ ] Verify JWT propagation and downstream JWT validation.
14. [ ] Add common errors, validation, correlation IDs, and auditing.
15. [ ] Add OpenAPI and bearer security documentation.
16. [ ] Add Dockerfiles and Compose configuration.
17. [ ] Run unit, integration, migration, and security tests.
18. [ ] Verify full startup from a clean checkout.
19. [ ] Review secrets, database isolation, routes, and logs.

### Phase 1 Definition of Done

- [ ] All Maven modules build with Java 24.
- [ ] PostgreSQL provides separate service databases.
- [ ] Each service owns its Flyway history and database.
- [ ] Eureka lists the gateway and all three services.
- [ ] Keycloak realm and roles are importable without real secrets.
- [ ] Every service validates JWTs independently.
- [ ] Role mapping and 401/403/200 behavior pass tests.
- [ ] Gateway routes versioned APIs correctly.
- [ ] Common error, validation, logging, and auditing foundations work.
- [ ] OpenAPI is available in local development.
- [ ] Docker Compose starts the complete local platform.
- [ ] Automated tests pass from a clean checkout.
- [ ] No business features or frontend code are included.

## 15. Hand-off to Phase 2

Phase 2 may rely on the service modules, database ownership boundaries, Flyway, JWT validation, role mapping, common error model, validation, pagination, correlation IDs, auditing, gateway routing, and OpenAPI foundations.

Phase 2 must still design and implement:
- service ownership matrix and relational ERDs;
- business entities, repositories, DTOs, constraints, and indexes;
- receiving, asset qualification, registration, assignment, and transfers;
- maintenance requests, inspection, diagnosis, approvals, work records, and parts/materials;
- disposal requests, approvals, and records;
- reporting queries and audit access rules;
- service integration contracts and service-to-service authentication;
- detailed business permissions and acceptance tests.

A running service skeleton is not evidence that its business functionality is complete.

## 16. Risks and assumptions

| Topic | Decision / risk | Follow-up |
|---|---|---|
| Java 24 | Retained as requested; non-LTS | Keep build reproducible and plan future LTS migration |
| Boot/Cloud versions | Requested versions retained | Verify release compatibility and artifacts |
| springdoc/Testcontainers | Exact versions not fixed here | Select compatible releases before build |
| Keycloak version | Must be pinned | Select tested image; avoid `latest` |
| Keycloak issuer | Host and container DNS differ | Verify JWT `iss` matches service configuration |
| Database bootstrap | Credentials must match service env | Inject secrets securely; never commit passwords |
| `user_accounts` | Not needed in every service | Create only in its owning service when justified |
| Gateway path prefix | Strip/retain choice affects controller routes | Standardize and test route convention |
| Service-to-service calls | Not needed in Phase 1 | Add client credentials only when required |
| CORS | Frontend is outside this phase | Add exact trusted origins later |
| Production deployment | Outside scope | Define TLS, backups, secret management, monitoring, and network policy separately |

**Implementation rule:** This is a specification, not evidence that code has already been implemented. Move a Linear issue to Done only after its code, tests, and verification evidence exist.

# ADDITIONAL IMPLEMENTATION TASK: PostgreSQL Installation and Local Database Infrastructure

## 1. Objective

Implement a complete, reliable, and reproducible PostgreSQL database infrastructure for the Asset-ERP backend project.

The objective is to establish the local database environment before implementing the business logic and database schemas of the individual microservices.

The implementation must follow the approved architecture and existing project documentation, especially:

- `configuration.md`
- `01-backend-foundation-and-security.md`
- `04-database-architecture-and-implementation.md`

Read these documents before making changes.

Do not introduce architectural changes or replace approved technologies without identifying the conflict and requesting clarification.

## 2. Approved Database Architecture

Use the following architecture:

- Database: PostgreSQL 16
- Infrastructure: Docker Compose
- Database server: One PostgreSQL container for local development
- Database separation: Three independent logical databases
- Database migration tool: Flyway
- ORM: Spring Data JPA / Hibernate
- Database validation: Hibernate `ddl-auto: validate`
- Database persistence: Docker named volume

Create the following logical databases:

| Database | Owner Service | Purpose |
|---|---|---|
| `asset_db` | Asset Service | Fixed asset lifecycle, registration, assignments, transfers, conditions, and disposal |
| `maintenance_db` | Maintenance Service | Maintenance requests, inspections, diagnoses, approvals, work orders, and maintenance records |
| `reporting_db` | Reporting Service | Reporting-related data and any approved reporting projections |

### Critical architectural rules

1. Each business microservice must own its database.
2. A service must only access its own database.
3. Do not create cross-database foreign keys.
4. Do not allow one microservice to directly query another microservice's database.
5. Cross-service information must be exchanged through approved APIs or explicitly documented integration mechanisms.
6. Do not combine all business tables into one shared database.
7. Do not introduce additional databases or microservices without approval.
8. A single PostgreSQL container is acceptable for local development, but database ownership and isolation must remain intact.

## 3. Step 1 — Inspect the Existing Project

Before implementation:

- Inspect the repository root.
- Inspect existing Docker and Docker Compose configurations.
- Inspect existing environment files and `.gitignore`.
- Inspect existing PostgreSQL dependencies and Spring Boot configurations.
- Inspect the Maven module structure.
- Check whether PostgreSQL infrastructure has already been implemented.
- Identify existing database configuration conventions.

Avoid creating duplicate configurations or replacing working implementations unnecessarily.

Produce a brief assessment containing:

- Existing infrastructure.
- Missing infrastructure.
- Files that need modification.
- Files that need creation.
- Any conflicts with approved documentation.

After inspection, proceed with implementation unless a genuine architectural ambiguity requires clarification.

## 4. Step 2 — Create the Database Infrastructure Folder Structure

Use the approved repository structure and organize database infrastructure under:

```text
infrastructure/
└── docker/
    ├── docker-compose.yml
    ├── .env.example
    └── postgres/
        ├── init/
        │   └── 01-create-databases.sql
        └── README.md
```

Responsibilities:

- `docker-compose.yml`: PostgreSQL container configuration.
- `.env.example`: Required environment variables and example values.
- `01-create-databases.sql`: Initial logical database creation.
- `README.md`: Database startup, shutdown, verification, and troubleshooting instructions.

Adapt these locations if the repository already has an approved equivalent structure.

Do not create duplicate infrastructure directories.

## 5. Step 3 — Configure PostgreSQL Using Docker Compose

Create or update the Docker Compose configuration.

Requirements:

- Use the approved PostgreSQL 16 image.
- Give the container a descriptive name, such as `asset-erp-postgres`.
- Expose PostgreSQL on port `5432` for local development.
- Configure the initial administrative database user through environment variables.
- Configure a persistent named Docker volume.
- Configure PostgreSQL health checks using `pg_isready`.
- Use `restart: unless-stopped`.
- Mount the initialization SQL directory into `/docker-entrypoint-initdb.d`.
- Ensure the configuration can be started and stopped independently of the backend services.
- Avoid exposing database ports unnecessarily in production configurations.

Use a persistent volume so that restarting or recreating the container does not accidentally erase database data.

Do not use container removal commands with volume deletion as part of ordinary startup or shutdown instructions.

## 6. Step 4 — Configure Environment Variables and Credentials

Create `.env.example` containing all required configuration variables.

At minimum, support:

- PostgreSQL administrative username.
- PostgreSQL administrative password.
- PostgreSQL port.
- Database names where required.
- Service-specific database connection credentials.

Security requirements:

1. Do not hardcode production credentials in source code.
2. Do not commit `.env` containing real credentials.
3. Add the actual `.env` file to `.gitignore`.
4. Provide an `.env.example` with placeholder values.
5. Use environment variables in Docker Compose and Spring Boot configuration.
6. Do not print passwords in logs.
7. Never use weak default credentials in production.

Document how developers should create their local `.env` file from `.env.example`.

## 7. Step 5 — Create the Three Logical Databases

Create an initialization SQL script that creates:

- `asset_db`
- `maintenance_db`
- `reporting_db`

Requirements:

- Database creation must be safe and understandable.
- Avoid creating duplicate databases.
- Use appropriate ownership and permissions.
- Do not create business tables in the initialization script.
- Do not put Flyway migrations in the PostgreSQL container initialization directory.

The database initialization script is responsible only for preparing the logical databases.

The business services will manage their own schemas through Flyway.

Important: PostgreSQL Docker initialization scripts execute automatically only when the container initializes a fresh data directory. It will not automatically run again on an existing persistent volume. Document this behavior clearly. Do not instruct developers to delete the persistent volume simply to rerun initialization scripts.

Provide a safe manual database creation procedure for an already initialized PostgreSQL instance.

## 8. Step 6 — Configure Database Users and Permissions

Implement a secure database access strategy.

Prefer separate database users for the three business services:

- `asset_service_user`
- `maintenance_service_user`
- `reporting_service_user`

Each user must have access only to its corresponding database.

Requirements:

- The Asset Service user must not access `maintenance_db` or `reporting_db`.
- The Maintenance Service user must not access `asset_db` or `reporting_db`.
- The Reporting Service user must not access `asset_db` or `maintenance_db`.
- The administrative PostgreSQL user must be reserved for infrastructure administration.
- Do not use the PostgreSQL superuser account as the normal Spring Boot datasource user.
- Grant only the permissions required for Flyway migrations and application runtime.
- Where practical, separate migration privileges from runtime privileges.
- Keep credential management outside the source code.

Document the privileges and ownership strategy.

If the current development setup temporarily uses a shared user, clearly identify it as a local-development shortcut and do not present it as the production security configuration.

## 9. Step 7 — Configure Spring Boot Database Connectivity

Configure each business microservice independently.

### Asset Service

Connect to:

`jdbc:postgresql://localhost:5432/asset_db`

Use the Asset Service database credentials.

### Maintenance Service

Connect to:

`jdbc:postgresql://localhost:5432/maintenance_db`

Use the Maintenance Service database credentials.

### Reporting Service

Connect to:

`jdbc:postgresql://localhost:5432/reporting_db`

Use the Reporting Service database credentials.

Requirements:

- Use environment-variable-based configuration.
- Configure the PostgreSQL JDBC driver dependency.
- Configure Spring Data JPA.
- Configure Flyway.
- Set Hibernate `ddl-auto` to `validate`.
- Enable Flyway migrations.
- Configure appropriate connection pool settings.
- Avoid duplicating unnecessary configuration across services.
- Do not introduce a shared datasource that connects all business services to one database.

### Important environment distinction

When Spring Boot runs directly on the host machine, use `localhost:5432`.

When Spring Boot runs inside Docker Compose, use the PostgreSQL service name and internal container port, for example:

`jdbc:postgresql://postgres:5432/asset_db`

Do not confuse host networking with Docker internal networking.

Use separate configuration profiles or environment variables where necessary.

## 10. Step 8 — Configure Flyway Migration Infrastructure

Prepare each business service to manage its own database migrations.

Expected structure:

```text
asset-service/
└── src/main/resources/
    └── db/
        └── migration/

maintenance-service/
└── src/main/resources/
    └── db/
        └── migration/

reporting-service/
└── src/main/resources/
    └── db/
        └── migration/
```

Requirements:

- Each service owns its Flyway migration history.
- Each service runs migrations against its own database.
- Use standard Flyway migration naming conventions.
- Never place one service's business migrations inside another service.
- Never use Hibernate schema generation to replace Flyway.
- Configure Hibernate to validate the schema after migrations.
- Keep migration scripts version-controlled.
- Never modify an already-applied migration to change an existing database schema; create a new migration instead.

Do not invent or implement business table definitions during this infrastructure task if the approved ERDs and schema implementation tasks have not yet been completed.

Actual business migrations must follow the approved database design.

## 11. Step 9 — Configure Database Health Checks and Startup Dependencies

Configure PostgreSQL health checks.

Requirements:

- Verify that PostgreSQL accepts connections.
- Ensure backend services do not attempt database initialization before PostgreSQL is ready.
- Configure Docker Compose health-based dependencies if backend services are included in the same Compose configuration.
- Provide meaningful startup failure messages.
- Avoid assuming that a running container automatically means the database is ready.

Do not unnecessarily combine all application services into the database infrastructure configuration if the existing project uses separate Compose files.

## 12. Step 10 — Verify the Database Infrastructure

Perform the following verification steps.

### A. Docker verification

- Start PostgreSQL using Docker Compose.
- Confirm the container is running.
- Confirm the health check reports healthy.
- Confirm the persistent volume exists.
- Confirm PostgreSQL is listening on the configured port.

### B. Database verification

Connect to PostgreSQL and verify:

- `asset_db` exists.
- `maintenance_db` exists.
- `reporting_db` exists.
- All three databases are accessible.
- Database users have the intended permissions.

### C. Connectivity verification

Test each Spring Boot service independently.

Confirm:

- Asset Service connects to `asset_db`.
- Maintenance Service connects to `maintenance_db`.
- Reporting Service connects to `reporting_db`.
- Invalid credentials result in connection failure.
- A service cannot access another service's database using its restricted application account.

### D. Persistence verification

1. Start PostgreSQL.
2. Create or migrate a test schema.
3. Stop the PostgreSQL container without deleting its volume.
4. Start PostgreSQL again.
5. Confirm that the database and test schema still exist.

### E. Flyway verification

Confirm:

- Flyway initializes successfully.
- Migration history is maintained independently for each service.
- Repeated service restarts do not rerun successfully applied migrations.
- Hibernate validation succeeds against the migrated schema.

## 13. Step 11 — Provide Developer Database Commands

Document the actual commands used by the repository.

At minimum, provide instructions for:

Start database:

```bash
docker compose up -d
```

Check containers:

```bash
docker compose ps
```

View logs:

```bash
docker compose logs -f postgres
```

Stop database without deleting persistent data:

```bash
docker compose stop
```

Stop and remove containers while preserving named volumes:

```bash
docker compose down
```

Connect to PostgreSQL:

```bash
docker exec -it asset-erp-postgres psql -U <admin-user> -d postgres
```

List databases:

```sql
\l
```

Connect to a logical database:

```sql
\c asset_db
```

List tables:

```sql
\dt
```

Exit:

```sql
\q
```

Explain destructive operations separately and warn developers before any command that deletes persistent database volumes.

## 14. Step 12 — Update Project Documentation

Update the appropriate existing documentation files.

### `01-backend-foundation-and-security.md`

Document:

- PostgreSQL 16 local installation approach.
- Docker Compose configuration.
- Environment variable setup.
- Database initialization.
- Database startup and shutdown.
- Local development connectivity.
- Database credential security.

### `04-database-architecture-and-implementation.md`

Document:

- Database ownership.
- Logical database separation.
- Database user and permission strategy.
- Service-specific datasource configuration.
- Flyway responsibilities.
- Schema validation.
- Database isolation rules.
- Integration testing requirements.

### `configuration.md`

Update only the project-wide configuration summary where necessary.

Keep the detailed implementation instructions in the appropriate dedicated documents.

Do not duplicate entire configuration sections across all three files.

## 15. Step 13 — Testing and Quality Requirements

Run appropriate checks after implementation.

Verify:

- Docker Compose configuration is valid.
- PostgreSQL starts successfully.
- All logical databases are created.
- Database credentials work as expected.
- Service-specific database connections work.
- Flyway starts successfully.
- Hibernate schema validation works.
- Database persistence works.
- Existing backend tests continue to pass.

Do not mark the infrastructure task as complete merely because the PostgreSQL container starts.

The database connectivity, isolation, and persistence checks must also pass.

## 16. Restrictions — Do Not Change Existing Project Architecture

The following restrictions are mandatory:

- Do not change Java 24.
- Do not change the approved Spring Boot version.
- Do not change the approved Spring Cloud version.
- Do not replace PostgreSQL.
- Do not replace Flyway.
- Do not remove Keycloak.
- Do not change Eureka or API Gateway architecture.
- Do not introduce MongoDB or another database.
- Do not introduce a message broker.
- Do not create a separate database microservice.
- Do not create a shared database for all business services.
- Do not introduce cross-service foreign keys.
- Do not add frontend implementation.
- Do not add outsourced maintenance functionality.
- Do not change unrelated business logic.
- Do not modify existing working configurations without justification.

If an existing implementation conflicts with these restrictions or the approved project documents, report the conflict before making an architectural change.

## 17. Expected Deliverables

At completion, provide:

1. PostgreSQL Docker Compose configuration.
2. PostgreSQL initialization SQL script.
3. `.env.example`.
4. Updated `.gitignore`.
5. Database users and permissions configuration.
6. Independent datasource configuration for each business service.
7. Flyway configuration for each business service.
8. Database health-check configuration.
9. Database setup and troubleshooting documentation.
10. Verification results and test evidence.

## 18. Final Implementation Report

Provide a final report containing:

| Area | Expected result |
|---|---|
| PostgreSQL installation | Completed / Not completed |
| Docker Compose | Completed / Not completed |
| Logical databases | Completed / Not completed |
| Database credentials | Completed / Not completed |
| Database permissions | Completed / Not completed |
| Asset Service connectivity | Passed / Failed |
| Maintenance Service connectivity | Passed / Failed |
| Reporting Service connectivity | Passed / Failed |
| Flyway configuration | Passed / Failed |
| Hibernate validation | Passed / Failed |
| Persistent storage | Passed / Failed |
| Documentation | Completed / Not completed |

Also provide:

- Files created.
- Files modified.
- Commands executed.
- Tests performed.
- Any unresolved issues.
- Any deviations from the approved architecture.

Do not claim that a test passed unless it was actually executed successfully.

## Definition of Done

This task is complete only when:

- PostgreSQL 16 runs successfully through Docker Compose.
- All three logical databases exist.
- Database credentials and permissions are configured.
- Each business service connects exclusively to its own database.
- Flyway is configured independently for each service.
- Database persistence is verified.
- Hibernate validation is configured.
- Infrastructure documentation is updated.
- No existing approved architecture or unrelated functionality has been changed.

**Implementation instruction:** Complete this infrastructure task before proceeding with business database schema implementation. Once all verification steps pass, continue with the existing PRIORITY 2 database architecture and schema implementation tasks in the master implementation prompt.



## 17. Backend Repository and Folder Structure


asset-erp/
│
├── README.md
├── CONTEXT.md
├── configuration.md
├── pom.xml
├── .gitignore
├── .env.example
│
├── docs/
│   │
│   ├── implementation/
│   │   ├── 01-backend-foundation-and-security.md
│   │   ├── 02-core-business-services.md
│   │   ├── 03-advanced-services-and-integration.md
│   │   ├── 04-database-architecture-and-implementation.md
│   │   └── MASTER-BACKEND-IMPLEMENTATION-PROMPT.md
│   │
│   ├── architecture/
│   │   ├── backend-architecture.md
│   │   ├── service-ownership-matrix.md
│   │   ├── database-architecture.md
│   │   ├── api-architecture.md
│   │   └── diagrams/
│   │       ├── system-architecture.mmd
│   │       ├── asset-service-erd.mmd
│   │       ├── maintenance-service-erd.mmd
│   │       └── reporting-service-erd.mmd
│   │
│   ├── api/
│   │   └── api-documentation.md
│   │
│   ├── setup/
│   │   ├── local-development.md
│   │   ├── database-setup.md
│   │   └── keycloak-setup.md
│   │
│   └── adr/
│       ├── ADR-001-microservices-architecture.md
│       ├── ADR-002-database-ownership.md
│       └── ADR-003-service-communication.md
│
├── infrastructure/
│   │
│   ├── docker/
│   │   ├── docker-compose.yml
│   │   └── keycloak/
│   │       └── realm-export.json
│   │
│   └── scripts/
│       ├── create-databases.sql
│       └── health-check.sh
│
├── backend/
│   │
│   ├── pom.xml
│   │
│   ├── discovery-server/
│   │   ├── pom.xml
│   │   └── src/
│   │       ├── main/
│   │       │   ├── java/
│   │       │   │   └── com/asseterp/discovery/
│   │       │   │       ├── DiscoveryServerApplication.java
│   │       │   │       └── config/
│   │       │   └── resources/
│   │       │       └── application.yml
│   │       └── test/
│   │
│   ├── api-gateway/
│   │   ├── pom.xml
│   │   └── src/
│   │       ├── main/
│   │       │   ├── java/
│   │       │   │   └── com/asseterp/gateway/
│   │       │   │       ├── GatewayApplication.java
│   │       │   │       ├── config/
│   │       │   │       ├── security/
│   │       │   │       ├── filters/
│   │       │   │       └── exception/
│   │       │   └── resources/
│   │       │       └── application.yml
│   │       └── test/
│   │
│   ├── asset-service/
│   │   ├── pom.xml
│   │   └── src/
│   │       ├── main/
│   │       │   ├── java/
│   │       │   │   └── com/asseterp/asset/
│   │       │   │       ├── AssetServiceApplication.java
│   │       │   │       │
│   │       │   │       ├── config/
│   │       │   │       ├── security/
│   │       │   │       │
│   │       │   │       ├── department/
│   │       │   │       │   ├── controller/
│   │       │   │       │   ├── service/
│   │       │   │       │   ├── repository/
│   │       │   │       │   ├── entity/
│   │       │   │       │   └── dto/
│   │       │   │       │
│   │       │   │       ├── category/
│   │       │   │       ├── receiving/
│   │       │   │       ├── asset/
│   │       │   │       ├── assignment/
│   │       │   │       ├── transfer/
│   │       │   │       ├── condition/
│   │       │   │       ├── disposal/
│   │       │   │       │
│   │       │   │       ├── integration/
│   │       │   │       ├── audit/
│   │       │   │       ├── exception/
│   │       │   │       └── common/
│   │       │   │
│   │       │   └── resources/
│   │       │       ├── application.yml
│   │       │       ├── application-dev.yml
│   │       │       └── db/
│   │       │           └── migration/
│   │       │               ├── V1__create_departments.sql
│   │       │               ├── V2__create_asset_categories.sql
│   │       │               ├── V3__create_receiving_tables.sql
│   │       │               ├── V4__create_assets.sql
│   │       │               ├── V5__create_asset_documents.sql
│   │       │               ├── V6__create_assignments.sql
│   │       │               ├── V7__create_transfers.sql
│   │       │               ├── V8__create_condition_history.sql
│   │       │               └── V9__create_disposal_tables.sql
│   │       │
│   │       └── test/
│   │           └── java/
│   │               └── com/asseterp/asset/
│   │                   ├── unit/
│   │                   ├── integration/
│   │                   └── security/
│   │
│   ├── maintenance-service/
│   │   ├── pom.xml
│   │   └── src/
│   │       ├── main/
│   │       │   ├── java/
│   │       │   │   └── com/asseterp/maintenance/
│   │       │   │       ├── MaintenanceServiceApplication.java
│   │       │   │       ├── config/
│   │       │   │       ├── security/
│   │       │   │       ├── request/
│   │       │   │       ├── inspection/
│   │       │   │       ├── diagnosis/
│   │       │   │       ├── approval/
│   │       │   │       ├── work/
│   │       │   │       ├── sparepart/
│   │       │   │       ├── material/
│   │       │   │       ├── integration/
│   │       │   │       ├── audit/
│   │       │   │       ├── exception/
│   │       │   │       └── common/
│   │       │   │
│   │       │   └── resources/
│   │       │       ├── application.yml
│   │       │       ├── application-dev.yml
│   │       │       └── db/
│   │       │           └── migration/
│   │       │               ├── V1__create_maintenance_requests.sql
│   │       │               ├── V2__create_inspections.sql
│   │       │               ├── V3__create_diagnoses.sql
│   │       │               ├── V4__create_approvals.sql
│   │       │               ├── V5__create_work_records.sql
│   │       │               └── V6__create_spare_parts_and_usage.sql
│   │       │
│   │       └── test/
│   │           └── java/
│   │               └── com/asseterp/maintenance/
│   │                   ├── unit/
│   │                   ├── integration/
│   │                   └── security/
│   │
│   └── reporting-service/
│       ├── pom.xml
│       └── src/
│           ├── main/
│           │   ├── java/
│           │   │   └── com/asseterp/reporting/
│           │   │       ├── ReportingServiceApplication.java
│           │   │       ├── config/
│           │   │       ├── security/
│           │   │       ├── assetreport/
│           │   │       ├── assignmentreport/
│           │   │       ├── maintenancereport/
│           │   │       ├── disposalreport/
│           │   │       ├── auditreport/
│           │   │       ├── report/
│           │   │       ├── integration/
│           │   │       ├── exception/
│           │   │       └── common/
│           │   │
│           │   └── resources/
│           │       ├── application.yml
│           │       └── db/
│           │           └── migration/
│           │               └── V1__create_report_records.sql
│           │
│           └── test/
│               └── java/
│
└── .github/
    └── workflows/
        └── backend-ci.yml
