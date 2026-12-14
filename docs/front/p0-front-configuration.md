# P0 — ASSET-ERP FRONTEND DISCOVERY, ARCHITECTURE & COMPLETE PROJECT SETUP

## 1. Role and Objective

Act as a Senior Frontend Architect, Next.js Engineer, TypeScript Developer, and Backend Integration Specialist.

Your task is to prepare the complete frontend foundation for **Asset-ERP — Integrated Fixed Asset and Workshop Management System**.

The backend implementation is already completed. Your responsibility is to inspect the existing backend, understand its actual APIs and security configuration, and establish a properly structured, maintainable frontend project.

Create the frontend inside a separate `frontend/` directory at the Asset-ERP repository root.

The implementation must follow the exact architectural folder organization defined in this prompt.

### Primary objectives

1. Inspect the completed backend and understand its architecture.
2. Discover actual REST API endpoints and their request/response contracts.
3. Understand existing Keycloak authentication and authorization.
4. Document the permissions and responsibilities of all seven user roles.
5. Establish the frontend technology stack.
6. Create the Next.js project inside `frontend/`.
7. Establish the requested folder structure.
8. Configure project dependencies and development tools.
9. Configure environment variables and backend API connectivity.
10. Prepare reusable frontend architecture and application infrastructure.
11. Verify that the frontend builds and runs successfully.
12. Produce professional frontend architecture and integration documentation.

**Important:** This phase establishes the frontend foundation. Do not implement the complete business dashboards, asset management pages, or maintenance workflows yet.

---

# 2. Existing Asset-ERP Architecture

Asset-ERP is an Integrated Fixed Asset and Workshop Management System.

The existing backend is built with:

| Component | Technology |
|---|---|
| Programming Language | Java 24 |
| Backend Framework | Spring Boot 4.2.0 |
| Microservices Framework | Spring Cloud 2026.0.0 |
| API Gateway | Spring Cloud Gateway |
| Service Discovery | Netflix Eureka |
| Database | PostgreSQL 16 |
| ORM | Spring Data JPA / Hibernate |
| Database Migration | Flyway |
| Authentication | Keycloak |
| Authorization | Spring Security |
| API Documentation | OpenAPI / Swagger |
| Build Tool | Maven |
| Containerization | Docker / Docker Compose |
| Testing | JUnit, Mockito, Spring Boot Test, Testcontainers |

### Existing backend services

- API Gateway
- Discovery Server
- Common Library
- Asset Service
- Maintenance Service
- Reporting Service

### Database ownership

The system has three separate logical databases:

- `asset_db`
- `maintenance_db`
- `reporting_db`

Each microservice owns its own data.

The frontend must communicate with backend services through the existing API Gateway and documented API integrations.

Do not communicate directly with PostgreSQL from the browser.

---

# 3. Frontend Technology Stack

Establish the following frontend stack.

| Component | Technology |
|---|---|
| Framework | Next.js with App Router |
| Language | TypeScript |
| Styling | Tailwind CSS |
| UI Components | shadcn/ui |
| Forms | React Hook Form |
| Form Validation | Zod |
| API Communication | Axios or native Fetch |
| Server State | TanStack Query |
| Authentication | Keycloak integration |
| Charts | Recharts |
| Icons | Lucide React |
| Testing | Vitest, React Testing Library, Playwright |
| Package Manager | npm |

### Technology requirements

1. Use the Next.js App Router.
2. Use TypeScript throughout the application.
3. Use strict TypeScript settings.
4. Use Tailwind CSS for styling.
5. Configure shadcn/ui for reusable interface components.
6. Use React Hook Form and Zod for form handling and validation.
7. Establish a centralized API client.
8. Configure TanStack Query for server-state management.
9. Prepare the frontend for Keycloak integration.
10. Configure the testing tools.
11. Use compatible stable package versions.
12. Keep the package lockfile committed.

Do not install unnecessary libraries or introduce overlapping solutions for the same responsibility.

Before installing dependencies, inspect the available Node.js and npm versions and select compatible package versions.

Document the actual versions installed in `package.json` and the frontend configuration documentation.

---

# 4. P0 — Backend Discovery and Analysis

Before creating frontend business functionality, inspect the existing backend.

Do not guess endpoint names, DTO structures, role permissions, or authentication behavior.

## 4.1 Inspect the backend repository

Inspect:

- Root README.
- Backend README, if available.
- Backend architecture documentation.
- Database architecture documentation.
- Service ownership matrix.
- Maven parent POM.
- Individual microservice POM files.
- API Gateway configuration.
- Discovery Server configuration.
- Asset Service source code.
- Maintenance Service source code.
- Reporting Service source code.
- Common Library.
- Controller classes.
- Service classes.
- DTOs.
- Entities.
- Exception handlers.
- Security configuration.
- Keycloak integration.
- OpenAPI configuration.
- Existing API documentation.

Identify the actual responsibilities of each microservice.

## 4.2 API endpoint discovery

Inspect every implemented REST controller.

For each endpoint, document:

| Field | Description |
|---|---|
| Service | Owning backend microservice |
| Endpoint | Actual URL path |
| HTTP Method | GET, POST, PUT, PATCH, DELETE |
| Description | Endpoint responsibility |
| Request DTO | Actual request structure |
| Response DTO | Actual response structure |
| Authentication | Whether authentication is required |
| Required Roles | Actual authorized roles |
| Validation | Existing validation requirements |
| Error Responses | Actual error response structure |

Group the endpoints by business module:

- Asset management.
- Asset registration.
- Asset assignments.
- Asset transfers.
- Asset disposal.
- Maintenance requests.
- Maintenance work orders.
- Approvals.
- Reporting.

Only document endpoints that actually exist.

If an expected endpoint is missing, identify it as an integration gap. Do not invent a replacement endpoint.

## 4.3 API response and error analysis

Inspect actual backend responses.

Identify:

- Standard success response structure.
- Paginated response structure.
- Error response structure.
- Validation error structure.
- Authentication error responses.
- Authorization error responses.
- Not-found responses.
- Conflict responses.
- Server error responses.

The frontend API client must eventually follow the real backend contracts.

Do not create a frontend response format that contradicts the existing backend.

## 4.4 Keycloak and role discovery

Inspect the existing Keycloak configuration and Spring Security implementation.

Identify:

- Realm configuration.
- Client configuration.
- Authentication flow.
- Token issuer.
- Token audience requirements.
- JWT claims.
- Role claim mapping.
- Access-token behavior.
- Logout behavior.
- Token expiration handling.
- Protected API requirements.
- Public endpoints.

Inspect how backend authorization maps Keycloak roles to application permissions.

The seven existing application roles are:

1. `SYSTEM_ADMIN`
2. `STORE_OFFICER`
3. `ASSET_OFFICER`
4. `DEPARTMENT_CUSTODIAN`
5. `WORKSHOP_TECHNICIAN`
6. `AUTHORIZED_MANAGER`
7. `AUDITOR`

Create a role-permission matrix based on actual backend authorization rules.

Do not assume that a role can access an operation simply because its name suggests it should.

**Security restriction:** Do not modify the existing Keycloak realm, clients, users, roles, authentication settings, or backend security configuration.

---

# 5. P0 — Create the Frontend Project

Create the following project location:

```text
AMS/
├── backend/
├── docs/
├── .agents/
├── frontend/
└── README.md
```

The frontend must be a standalone Next.js application.

Do not move backend files or change the Maven project structure.

## 5.1 Initialize Next.js

Create the project using:

- Next.js.
- App Router.
- TypeScript.
- Tailwind CSS.
- ESLint.
- `src/` directory disabled, because the requested structure places `app/` and other directories directly under `frontend/`.
- npm package manager.

The resulting application must use:

```text
frontend/
├── app/
├── package.json
├── tsconfig.json
└── ...
```

Do not create another nested application directory such as:

```text
frontend/my-app/
```

The `frontend/` directory itself must be the application root.

---

# 6. Required Frontend Folder Structure

Implement the following structure.

Preserve the main directory names and their architectural responsibilities.

```text
frontend/
│
├── .next/                       # Next.js generated files
│
├── app/                         # Next.js App Router
│   ├── (auth)/
│   │   └── login/
│   │       └── page.tsx
│   │
│   ├── (dashboard)/
│   │   ├── admin/
│   │   │   └── page.tsx
│   │   ├── store/
│   │   │   └── page.tsx
│   │   ├── assets/
│   │   │   └── page.tsx
│   │   ├── custodian/
│   │   │   └── page.tsx
│   │   ├── maintenance/
│   │   │   └── page.tsx
│   │   ├── manager/
│   │   │   └── page.tsx
│   │   └── auditor/
│   │       └── page.tsx
│   │
│   ├── layout.tsx
│   ├── page.tsx
│   ├── globals.css
│   └── not-found.tsx
│
├── entities/                    # Core business entities
│   ├── asset/
│   ├── department/
│   ├── employee/
│   ├── assignment/
│   ├── transfer/
│   ├── maintenance/
│   └── approval/
│
├── features/                    # User-facing business functionality
│   ├── authentication/
│   ├── asset-registration/
│   ├── asset-management/
│   ├── asset-assignment/
│   ├── asset-transfer/
│   ├── asset-disposal/
│   ├── maintenance-requests/
│   ├── maintenance-work-orders/
│   ├── approvals/
│   └── reporting/
│
├── processes/                   # Multi-step business workflows
│   ├── asset-registration/
│   ├── asset-assignment/
│   ├── asset-transfer/
│   ├── maintenance-lifecycle/
│   └── approval-workflow/
│
├── public/                      # Static assets
│   ├── images/
│   ├── icons/
│   └── logos/
│
├── scripts/                     # Development and utility scripts
│
├── services/                    # Backend API integrations
│   ├── api-client.ts
│   ├── asset-service/
│   ├── maintenance-service/
│   ├── reporting-service/
│   ├── auth-service/
│   └── types/
│
├── shared/                      # Reusable application infrastructure
│   ├── components/
│   ├── layouts/
│   ├── hooks/
│   ├── providers/
│   ├── constants/
│   ├── utils/
│   └── types/
│
├── tests/                       # Frontend testing
│   ├── unit/
│   ├── integration/
│   └── e2e/
│
├── widgets/                     # Reusable dashboard and UI widgets
│   ├── dashboard-stats/
│   ├── asset-summary/
│   ├── maintenance-summary/
│   ├── recent-activities/
│   ├── pending-approvals/
│   └── charts/
│
├── .env.example
├── .gitignore
├── eslint.config.mjs
├── middleware.ts
├── instrumentation.ts
├── next.config.ts
├── package.json
├── tsconfig.json
├── postcss.config.mjs
└── README.md
```

### Folder creation rules

1. Create all required top-level directories.
2. Create appropriate subdirectories.
3. Add meaningful starter files only where they have a clear purpose.
4. Do not fill the project with unnecessary empty components.
5. Do not implement unfinished business features just to populate folders.
6. Add a README or architecture note explaining the responsibility of complex modules where useful.
7. Keep imports organized and use consistent naming conventions.
8. Use kebab-case for directory names.
9. Use PascalCase for React component filenames.
10. Use descriptive filenames for services, utilities, hooks, and types.

### Important Next.js generated files

- `.next/` must be generated by Next.js when the application runs.
- `node_modules/` must be generated by npm.
- Neither directory should be manually populated or committed to Git.
- Preserve `middleware.ts` as the requested authentication and routing integration entry point, following the conventions supported by the selected Next.js version. If that version requires a different convention, document the compatibility issue and use the supported equivalent without creating competing routing files.

---

# 7. Folder Responsibilities and Architecture

Follow these architectural boundaries.

## 7.1 app/

Responsible for:

- Next.js routes.
- Route layouts.
- Page composition.
- Root providers.
- Not-found handling.
- Route-level loading and error boundaries where needed.

Do not place all business logic inside `app/`.

Use route groups `(auth)` and `(dashboard)` to organize the application without unnecessarily changing public URL paths.

## 7.2 entities/

Responsible for:

- Business entity types.
- Entity-specific models.
- Entity-related reusable presentation components.
- Entity-related utility functions.

Examples:

```text
entities/
└── asset/
    ├── model/
    │   └── asset.types.ts
    ├── ui/
    └── index.ts
```

Do not duplicate backend database entities blindly. Frontend models must represent API-facing data contracts.

## 7.3 features/

Responsible for individual user-facing capabilities.

For example:

```text
features/
└── asset-registration/
    ├── components/
    ├── hooks/
    ├── schemas/
    ├── types/
    └── index.ts
```

Each feature should be modular and reusable.

Do not mix unrelated business functionality.

## 7.4 processes/

Responsible for coordinating multiple features into complete business workflows.

Examples:

- Asset registration workflow.
- Asset assignment workflow.
- Asset transfer workflow.
- Maintenance lifecycle.
- Approval workflow.

Processes must use existing backend operations and preserve actual backend workflow rules.

## 7.5 services/

Responsible for backend communication.

Create a centralized API client in:

```text
services/api-client.ts
```

Prepare separate service integration modules:

```text
services/
├── api-client.ts
├── asset-service/
├── maintenance-service/
├── reporting-service/
├── auth-service/
└── types/
```

Responsibilities:

- Base API configuration.
- Authentication header integration.
- Request handling.
- Response handling.
- Error normalization.
- API endpoint organization.
- Type-safe API communication.

The frontend must use the existing API Gateway rather than directly accessing individual microservice ports.

## 7.6 shared/

Responsible for reusable application infrastructure:

```text
shared/
├── components/
├── layouts/
├── hooks/
├── providers/
├── constants/
├── utils/
└── types/
```

Examples:

- Reusable buttons.
- Loading indicators.
- Error messages.
- Modal components.
- Form components.
- Application providers.
- Reusable hooks.
- Formatting utilities.
- Shared application types.

Do not put business-specific logic in shared utilities.

## 7.7 widgets/

Responsible for reusable dashboard sections.

Examples:

- Statistics cards.
- Asset summary.
- Maintenance summary.
- Recent activities.
- Pending approvals.
- Charts.

Widgets should be reusable across appropriate role dashboards.

Do not implement the actual dashboard data integration in this phase.

---

# 8. Frontend Configuration

Configure the essential project files.

## 8.1 package.json

Create useful scripts:

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint .",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test"
  }
}
```

Adjust these scripts if required by the installed tool versions and testing configuration.

Do not leave scripts pointing to missing tools.

## 8.2 tsconfig.json

Configure:

- Strict TypeScript.
- Next.js compatibility.
- Consistent path aliases.
- Correct module resolution.
- Proper JSX configuration.

Use a path alias such as:

```text
@/*
```

Ensure the alias works across the application.

## 8.3 next.config.ts

Configure only the settings required by the project.

Review:

- TypeScript configuration.
- Build behavior.
- Image handling.
- Development requirements.
- Backend integration requirements.

Do not disable important build checks to force a successful build.

## 8.4 ESLint

Configure ESLint for:

- Next.js.
- TypeScript.
- React.
- Consistent code quality.

Do not disable rules globally merely to eliminate warnings.

## 8.5 Tailwind CSS

Configure Tailwind CSS and establish the foundation for the design system.

Prepare:

- Theme variables.
- Background and foreground colors.
- Primary and secondary colors.
- Border colors.
- Typography.
- Spacing conventions.
- Border radius.
- Responsive breakpoints.

Do not invent a final brand palette without checking the existing Asset-ERP branding or approved design requirements.

## 8.6 shadcn/ui

Initialize shadcn/ui using the installed project configuration.

Prepare reusable component infrastructure.

Do not generate every possible UI component unnecessarily.

Only install the components needed for the initial foundation.

---

# 9. Environment Variables and API Connectivity

Create:

```text
frontend/.env.example
```

Inspect the actual backend configuration before defining environment variables.

Prepare documented placeholders for the values that are genuinely required.

For example:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:<gateway-port>

KEYCLOAK_URL=http://localhost:<keycloak-port>
KEYCLOAK_REALM=<existing-realm>
KEYCLOAK_CLIENT_ID=<existing-client-id>
```

These are illustrative placeholders. Replace them with actual values discovered from the existing backend configuration.

Important security requirements:

- Do not commit `.env`.
- Do not expose client secrets through `NEXT_PUBLIC_` variables.
- Do not place confidential credentials in browser-accessible code.
- Do not invent Keycloak realm names or client identifiers.
- Do not change the existing backend ports.
- Document the environment variables and their purpose.

Prepare the API client so that all frontend backend requests use the configured API Gateway base URL.

Do not implement fake API endpoints.

---

# 10. Authentication Preparation

Prepare the authentication architecture for Keycloak.

Inspect the actual Keycloak configuration and document:

- Realm.
- Client.
- Client type.
- Redirect URLs.
- Logout behavior.
- Token handling.
- Role extraction.
- Authentication requirements.

Prepare the appropriate frontend integration structure under:

```text
features/authentication/
services/auth-service/
shared/providers/
```

Prepare the routing integration entry point:

```text
middleware.ts
```

However, do not implement a complete login workflow or make assumptions about token storage before confirming the existing Keycloak flow and the selected Next.js authentication architecture.

Security requirements:

- Never hardcode tokens.
- Never expose client secrets.
- Never rely on frontend role checks as the only authorization mechanism.
- Backend authorization remains authoritative.
- Protected routes must not expose confidential information before authentication is verified.

Full authentication implementation belongs to P2.

---

# 11. Application Foundation

Create the minimum required application files.

## Root layout

Implement:

```text
app/layout.tsx
```

Responsibilities:

- Root HTML structure.
- Global styles.
- Application metadata.
- Required global providers.
- Font configuration if approved.

## Global styles

Implement:

```text
app/globals.css
```

Responsibilities:

- Tailwind imports/directives appropriate to the installed version.
- CSS reset or base styles where required.
- Theme variables.
- Basic global typography.
- Consistent layout foundations.

## Root page

Implement:

```text
app/page.tsx
```

Create a minimal entry page that directs users to the appropriate initial application experience.

Do not create a fully functional dashboard or assume a user is authenticated.

## Login route

Prepare:

```text
app/(auth)/login/page.tsx
```

Create only a basic placeholder or setup screen if necessary.

Full login UI and authentication behavior belong to P2.

## Dashboard routes

Create the requested route directories for:

- Admin.
- Store.
- Assets.
- Custodian.
- Maintenance.
- Manager.
- Auditor.

Prepare minimal placeholder pages only.

Do not populate them with fake statistics, hardcoded records, or invented backend data.

---

# 12. Documentation Deliverables

Create a separate frontend documentation directory:

```text
docs/
└── frontend/
    ├── configuration.md
    ├── frontend-architecture.md
    ├── folder-structure.md
    ├── api-integration-inventory.md
    ├── authentication-and-roles.md
    └── local-development-setup.md
```

## configuration.md

Document:

- Approved frontend stack.
- Actual installed versions.
- Development tools.
- Package manager.
- Project conventions.
- Environment requirements.

## frontend-architecture.md

Document:

- Application architecture.
- Responsibilities of each major folder.
- Component organization.
- API communication architecture.
- State management strategy.
- Authentication integration approach.

## folder-structure.md

Document the actual created directory structure and the responsibility of each directory.

## api-integration-inventory.md

Document actual backend endpoints discovered during inspection.

Include:

- HTTP methods.
- Endpoint paths.
- Owning service.
- Request and response DTOs.
- Required permissions.
- Error response behavior.

Clearly mark endpoints that are missing, undocumented, or not yet verified.

## authentication-and-roles.md

Document:

- Existing Keycloak configuration.
- Application roles.
- Actual authorization mappings.
- Protected API requirements.
- Frontend authentication integration plan.

## local-development-setup.md

Explain:

- Node.js requirements.
- npm installation.
- Dependency installation.
- Environment setup.
- Development server startup.
- Build commands.
- Test commands.
- Backend connectivity requirements.

Also update the frontend README with clear setup instructions.

---

# 13. Testing and Verification

After creating the project foundation, execute the available checks.

## 13.1 Dependency verification

```bash
npm install
npm ls
```

Verify that dependencies are installed correctly and there are no unresolved dependency conflicts.

## 13.2 Linting

```bash
npm run lint
```

Fix actual lint errors.

## 13.3 TypeScript verification

```bash
npm run typecheck
```

Fix all TypeScript errors.

## 13.4 Unit testing

```bash
npm test
```

Verify that the configured testing environment works.

Create meaningful initial tests for the frontend foundation where appropriate.

## 13.5 Production build

```bash
npm run build
```

The application must compile successfully.

Do not disable TypeScript, ESLint, or other important build validation to force a successful result.

## 13.6 Development server

```bash
npm run dev
```

Verify:

- The application starts.
- The root page loads.
- Route groups are recognized.
- Placeholder routes load.
- No critical browser console errors occur.
- Global styling loads.
- No broken imports exist.

## 13.7 Backend connectivity

Verify that the configured API Gateway is reachable when the backend is running.

Test a suitable existing, non-destructive endpoint.

Do not create or modify business records merely to verify connectivity.

If the backend is unavailable, document the connectivity test as blocked rather than failed frontend functionality.

---

# 14. Strict Scope Restrictions

This is a frontend foundation and preparation task.

Do not:

1. Modify the existing backend implementation.
2. Modify backend Maven dependencies.
3. Change PostgreSQL schemas or migrations.
4. Change Keycloak realm configuration.
5. Change existing Keycloak roles or clients.
6. Change API Gateway configuration.
7. Modify Eureka configuration.
8. Introduce new backend services.
9. Introduce another database.
10. Create a separate Identity microservice.
11. Create outsourced maintenance functionality.
12. Introduce fake API endpoints.
13. Hardcode dashboard statistics or business records.
14. Build all business modules in this phase.
15. Introduce unnecessary architecture patterns or libraries.
16. Replace the requested folder structure with another architecture.
17. Create duplicate API clients or competing authentication implementations.

If backend integration gaps are discovered, document them without modifying the backend.

---

# 15. P0 Definition of Done

P0 is complete only when all applicable requirements below are satisfied.

### Backend discovery

- [ ] Backend architecture inspected.
- [ ] All existing microservices inspected.
- [ ] Existing REST endpoints inventoried.
- [ ] Request and response DTOs documented.
- [ ] API Gateway configuration inspected.
- [ ] Error response structures documented.
- [ ] Keycloak configuration inspected.
- [ ] Existing roles and permissions documented.
- [ ] Missing API contracts identified.

### Frontend project

- [ ] Next.js project created inside `frontend/`.
- [ ] App Router configured.
- [ ] TypeScript configured.
- [ ] Tailwind CSS configured.
- [ ] shadcn/ui initialized.
- [ ] Required dependencies installed.
- [ ] ESLint configured.
- [ ] TypeScript path aliases configured.
- [ ] Environment example created.
- [ ] `.gitignore` configured.
- [ ] Required folder structure created.
- [ ] README created.
- [ ] Documentation created.

### Application foundation

- [ ] Root layout implemented.
- [ ] Global styles configured.
- [ ] Root page implemented.
- [ ] Login route prepared.
- [ ] Seven role-based route directories prepared.
- [ ] API client foundation prepared.
- [ ] Authentication integration structure prepared.
- [ ] Shared providers prepared.
- [ ] Testing infrastructure configured.

### Verification

- [ ] Dependencies installed successfully.
- [ ] Lint passes.
- [ ] TypeScript check passes.
- [ ] Initial tests pass.
- [ ] Production build passes.
- [ ] Development server starts.
- [ ] Required routes load.
- [ ] Backend connectivity verified or explicitly marked blocked.
- [ ] No backend configuration was changed.

---

# 16. Final P0 Completion Report

At the end, create:

`docs/frontend/p0-setup-report.md`

Include:

### A. Project Setup Summary

Describe what was created and configured.

### B. Technology Stack

List the actual installed versions of:

- Node.js.
- npm.
- Next.js.
- React.
- TypeScript.
- Tailwind CSS.
- shadcn/ui.
- Other major dependencies.

### C. Folder Structure

Show the actual generated frontend directory tree.

### D. Backend Discovery Results

Summarize:

- Microservices discovered.
- API endpoints documented.
- API integration gaps.
- Authentication findings.
- Role and permission findings.

### E. Verification Results

| Check | Result | Details |
|---|---|---|
| npm install | | |
| Dependency verification | | |
| ESLint | | |
| TypeScript | | |
| Unit tests | | |
| Production build | | |
| Development server | | |
| Route verification | | |
| Backend connectivity | | |

### F. Final Status

Choose one:

- **COMPLETED:** All required P0 setup and verification tasks passed.
- **COMPLETED WITH WARNINGS:** The foundation is ready, but noncritical issues remain.
- **INCOMPLETE:** Important setup or verification requirements remain.
- **BLOCKED:** An external dependency or environment issue prevents completion.

### G. Outstanding Work

List anything that must be addressed before P1.

---

# 17. Final Execution Instructions

Execute this phase in the following order:

1. Inspect the existing repository.
2. Inspect the completed backend.
3. Document backend API contracts and security requirements.
4. Confirm the frontend architecture.
5. Initialize Next.js inside `frontend/`.
6. Install and configure dependencies.
7. Create the exact requested folder structure.
8. Configure application foundations.
9. Prepare API integration and authentication architecture.
10. Create frontend documentation.
11. Run lint, type checking, tests, and production build.
12. Verify the development server and available backend connectivity.
13. Produce the final P0 completion report.

**Do not stop after generating the folder structure. Actually create the project, configure it, run the verification commands, and document the results.**

Work incrementally. Inspect before changing anything. Preserve the existing backend.

The final result must be a clean, properly configured, maintainable Next.js frontend foundation that is ready for the next implementation phase:

**P1 — Frontend Foundation and Design System.**