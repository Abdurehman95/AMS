# P3 — ASSET-ERP MAIN DASHBOARDS AND ROLE-BASED NAVIGATION IMPLEMENTATION PROMPT

## 1. Role and Objective

Act as a Senior Next.js Engineer, Enterprise Dashboard Architect, UI/UX Designer, and Frontend Integration Engineer.

Your task is to implement the complete landing experience, application navigation, and role-specific dashboards for Asset-ERP — Integrated Fixed Asset and Workshop Management System.

P0 established the frontend project and backend API discovery.

P1 established the frontend design system, reusable components, application shell, and responsive layouts.

P2 implemented Keycloak authentication, secure session management, protected routes, and role-based authorization.

P3 must integrate these foundations into a fully functional dashboard experience for all seven Asset-ERP roles.

### Main objectives

1. Implement the application landing experience.
2. Implement automatic role-based dashboard redirection.
3. Implement seven separate role-specific dashboards.
4. Implement centralized role-aware navigation.
5. Integrate dashboard widgets with existing backend APIs.
6. Display relevant operational statistics.
7. Implement reusable dashboard components.
8. Implement dashboard filtering and navigation interactions.
9. Implement loading, empty, error, and unauthorized states.
10. Ensure responsive dashboard layouts.
11. Verify role-specific access and navigation.
12. Produce a comprehensive P3 implementation report.

**Do not merely create seven static dashboard designs. Implement functional dashboards connected to the existing backend APIs wherever the required endpoints are available.**

---

# 2. Project Context

Asset-ERP is an Integrated Fixed Asset and Workshop Management System.

The system has seven application roles:

| Role | Responsibility |
|---|---|
| SYSTEM_ADMIN | System administration and authorized configuration |
| STORE_OFFICER | Purchase and donation records and verification |
| ASSET_OFFICER | Asset registration and lifecycle management |
| DEPARTMENT_CUSTODIAN | Assigned assets and departmental custody responsibilities |
| WORKSHOP_TECHNICIAN | Internal inspection, diagnosis, and maintenance work |
| AUTHORIZED_MANAGER | Approval of authorized transfers, major maintenance, and disposal |
| AUDITOR | Audit and accountability review |

The system uses:

- Next.js App Router.
- TypeScript.
- Tailwind CSS.
- shadcn/ui.
- Keycloak authentication.
- Spring Boot microservices.
- Spring Cloud Gateway.
- Eureka service discovery.
- PostgreSQL.

Preserve the existing approved technology stack and implementation.

---

# 3. Mandatory Pre-Implementation Inspection

Before writing code, inspect the existing frontend, backend API documentation, and P0–P2 implementation.

## 3.1 Frontend inspection

Review:

- `app/`
- `entities/`
- `features/`
- `processes/`
- `services/`
- `shared/`
- `widgets/`
- `tests/`
- `middleware.ts`
- Existing authentication providers.
- Existing session utilities.
- Existing role and permission configuration.
- Existing navigation configuration.
- Existing application shell.
- Existing dashboard components.
- P1 design system.
- P2 authentication implementation.

Reuse existing implementations.

Do not duplicate the sidebar, header, authentication logic, API client, or design tokens.

## 3.2 Backend API inspection

Inspect the actual backend implementation and API documentation.

Identify endpoints for:

- Asset records.
- Asset registration.
- Asset status and condition.
- Asset assignments.
- Asset transfers.
- Asset disposal.
- Purchase and donation records.
- Maintenance requests.
- Maintenance work orders.
- Maintenance status.
- Approvals.
- Departments.
- Employees.
- Reports.
- Audit information.

For every dashboard data requirement, identify:

| Item | Required information |
|---|---|
| Widget | Dashboard component requiring data |
| API endpoint | Actual existing endpoint |
| HTTP method | Actual method |
| Response DTO | Actual response structure |
| Required role | Backend-authorized role |
| Filters | Supported query parameters |
| Integration status | Available, unavailable, or blocked |

**Do not invent API endpoints, DTO fields, response properties, or business metrics.**

If a required endpoint does not exist, document the missing functionality instead of silently introducing fake API integrations.

## 3.3 Authentication inspection

Verify that P2 provides:

- Authenticated user information.
- Actual Keycloak roles.
- Session retrieval.
- Centralized role utilities.
- Permission checks.
- Protected route handling.
- Role-based dashboard redirection.

Reuse these implementations.

Do not introduce a second authentication or authorization system.

---

# 4. Application Landing Experience

Implement the main landing experience.

The application root route must provide a proper entry point for authenticated and unauthenticated users.

## 4.1 Unauthenticated users

When an unauthenticated visitor opens the application:

- Redirect them to the existing login experience.
- Do not expose protected dashboard information.
- Preserve a valid requested return URL when supported.
- Reject unsafe external redirect destinations.

## 4.2 Authenticated users

When an authenticated user opens `/`:

1. Retrieve the authenticated session.
2. Identify the user's actual application roles.
3. Determine the appropriate landing dashboard.
4. Redirect the user to the authorized dashboard.
5. Handle missing or unsupported roles safely.

Use the centralized role-to-dashboard mapping established in P2.

## 4.3 Multiple-role users

Inspect the existing Keycloak role assignments and backend authorization rules.

If a user has multiple roles:

- Preserve all assigned roles.
- Follow an explicitly documented landing-page policy.
- Do not automatically grant higher privileges.
- Do not assume SYSTEM_ADMIN has priority unless approved.
- Where appropriate, allow the user to access other authorized dashboards through navigation.

Do not use query parameters or user-controlled values to determine the user's permissions.

---

# 5. Dashboard Architecture

Implement seven role-specific dashboard experiences.

Use the existing Next.js App Router:

```text
app/
├── (dashboard)/
│   ├── layout.tsx
│   │
│   ├── admin/
│   │   └── page.tsx
│   │
│   ├── store/
│   │   └── page.tsx
│   │
│   ├── assets/
│   │   └── page.tsx
│   │
│   ├── custodian/
│   │   └── page.tsx
│   │
│   ├── maintenance/
│   │   └── page.tsx
│   │
│   ├── manager/
│   │   └── page.tsx
│   │
│   └── auditor/
│       └── page.tsx
│
└── page.tsx
```

All dashboards must use the shared P1 application shell.

Do not implement separate sidebar or header systems for individual roles.

## Dashboard design requirements

Each dashboard must have:

- Role-specific page title.
- Welcome or contextual introduction.
- Relevant summary statistics.
- Relevant operational widgets.
- Recent or pending activities where supported.
- Relevant quick actions.
- Relevant navigation links.
- Appropriate data filtering where supported.
- Loading states.
- Empty states.
- Error states.
- Responsive layout.

Avoid presenting irrelevant information.

The dashboards must reflect the actual business responsibilities of each role.

---

# 6. Dashboard 1 — SYSTEM_ADMIN

Route:

`/admin`

## Purpose

Provide a system-wide operational overview for authorized system administrators.

## Recommended dashboard sections

### A. System Overview

Display relevant available statistics, such as:

- Total registered assets.
- Total departments.
- Total employees.
- Active maintenance work orders.
- Pending approvals.
- Asset status distribution.

Only display metrics supported by actual backend endpoints and authorization rules.

### B. Asset Overview

Prepare widgets for:

- Asset distribution by category.
- Asset distribution by status.
- Asset condition overview.
- Recently registered assets.

### C. Maintenance Overview

Display:

- Open maintenance requests.
- Active work orders.
- Completed maintenance activities.
- Maintenance status distribution.

### D. Operational Activity

Prepare:

- Recent asset registrations.
- Recent assignments and transfers.
- Recent maintenance activity.
- Pending operational items.

Only show activity information if an appropriate backend API exists.

### E. Quick Actions

Provide navigation to authorized application sections, such as:

- Asset management.
- Department overview.
- Employee overview.
- Maintenance overview.
- Reporting.
- System administration features that actually exist.

Do not create fake administrative functions or assume the system administrator has unrestricted business permissions.

---

# 7. Dashboard 2 — STORE_OFFICER

Route:

`/store`

## Purpose

Help the Store Officer manage and monitor asset acquisition records.

## Recommended dashboard sections

### A. Acquisition Overview

Display supported metrics for:

- Total purchase records.
- Total donation records.
- Records awaiting verification.
- Verified acquisition records.
- Recently recorded acquisitions.

### B. Purchase and Donation Summary

Provide a summary of:

- Purchases.
- Donations.
- Verification status.
- Recent acquisition records.

### C. Pending Work

Display:

- Records awaiting verification.
- Incomplete acquisition records, if supported.
- Recently submitted records.

### D. Quick Actions

Provide navigation to:

- Record purchase.
- Record donation.
- View acquisition records.
- Verify acquisition records, where authorized.
- View acquisition history.

Only expose actions permitted by the actual backend role permissions.

Do not implement acquisition business workflows in this phase. Those belong to the relevant business-module implementation phase.

---

# 8. Dashboard 3 — ASSET_OFFICER

Route:

`/assets`

## Purpose

Provide the main operational dashboard for asset lifecycle management.

## Recommended dashboard sections

### A. Asset Statistics

Display:

- Total registered assets.
- Active assets.
- Assigned assets.
- Available assets.
- Under-maintenance assets.
- Disposed assets.

Use the actual backend status definitions.

Do not assume status categories if the backend uses different values.

### B. Asset Distribution

Prepare:

- Assets by category.
- Assets by department.
- Assets by condition.
- Assets by status.

Use actual API data.

### C. Asset Lifecycle Activities

Display relevant information for:

- Recently registered assets.
- Recent assignments.
- Recent transfers.
- Recent condition updates.
- Pending asset-related actions.

### D. Asset Management Shortcuts

Provide navigation to:

- Asset registration.
- Asset inventory.
- Asset assignments.
- Asset transfers.
- Asset disposal.
- Asset history.

Only display authorized functionality.

---

# 9. Dashboard 4 — DEPARTMENT_CUSTODIAN

Route:

`/custodian`

## Purpose

Help Department Custodians monitor and manage the assets assigned to their custody.

The dashboard must focus on the authenticated custodian's permitted department and assigned asset records.

## Recommended dashboard sections

### A. My Asset Overview

Display:

- Total assigned assets.
- Assets currently in use.
- Assets requiring attention.
- Assets under maintenance.
- Pending return or transfer actions, where supported.

Do not expose assets belonging to other departments unless the backend explicitly authorizes that access.

### B. Asset Condition

Prepare:

- Asset condition summary.
- Assets reported as damaged.
- Assets requiring inspection.
- Recently updated asset conditions.

### C. Asset Activities

Display:

- Recently assigned assets.
- Recent transfers.
- Asset return history.
- Maintenance requests associated with the custodian's assets.

### D. Quick Actions

Provide navigation to:

- My assigned assets.
- Report asset issues.
- View asset details.
- View assignment history.
- View maintenance requests.

Only include actions actually supported by the backend.

---

# 10. Dashboard 5 — WORKSHOP_TECHNICIAN

Route:

`/maintenance`

## Purpose

Provide a maintenance operations dashboard for internal workshop technicians.

Important business restriction:

**Asset-ERP does not support outsourced maintenance.**

Do not introduce external maintenance providers, external garages, outsourcing workflows, or third-party maintenance actors.

## Recommended dashboard sections

### A. Maintenance Overview

Display:

- Open maintenance requests.
- Pending inspections.
- Active work orders.
- Work orders in progress.
- Completed work orders.

Use actual maintenance statuses.

### B. Work Order Overview

Prepare:

- Assigned work orders.
- Work orders awaiting diagnosis.
- Work orders in progress.
- Work orders awaiting completion.
- Recently completed work.

### C. Maintenance Activities

Display:

- Recent inspections.
- Recent diagnoses.
- Maintenance history.
- Recently updated work orders.

### D. Quick Actions

Provide navigation to:

- Maintenance requests.
- Work orders.
- Asset inspection.
- Diagnosis.
- Work completion.
- Maintenance history.

Only expose operations authorized by the existing backend permissions.

Do not implement the complete maintenance workflow in P3.

---

# 11. Dashboard 6 — AUTHORIZED_MANAGER

Route:

`/manager`

## Purpose

Provide an approval and operational oversight dashboard.

The manager should be able to quickly identify items requiring authorized review and decisions.

## Recommended dashboard sections

### A. Approval Overview

Display:

- Pending transfer approvals.
- Pending major maintenance approvals.
- Pending disposal approvals.
- Total pending approvals.

Only display approval types supported by the actual backend.

### B. Approval Queue

Prepare a reusable approval summary containing:

- Reference number.
- Request type.
- Requesting department or user, if available.
- Submission date.
- Current status.
- Available authorized action.

### C. Operational Overview

Display relevant summaries for:

- Asset transfers.
- Maintenance activities.
- Disposal requests.
- Department asset activities.

### D. Quick Actions

Provide navigation to:

- Pending approvals.
- Approval history.
- Transfer requests.
- Major maintenance requests.
- Disposal requests.

Do not allow the manager to approve operations outside their backend permissions.

Do not implement approval processing in this phase.

---

# 12. Dashboard 7 — AUDITOR

Route:

`/auditor`

## Purpose

Provide a read-oriented dashboard for audit and accountability review.

The auditor should be able to monitor available asset lifecycle and maintenance records without receiving unauthorized modification capabilities.

## Recommended dashboard sections

### A. Audit Overview

Display available metrics for:

- Total registered assets.
- Asset lifecycle activities.
- Transfers.
- Assignments.
- Disposal records.
- Maintenance activities.

### B. Asset Accountability

Prepare summaries for:

- Asset distribution by department.
- Asset condition.
- Asset status.
- Asset assignment history.

### C. Audit and Activity Records

Display available information for:

- Recent asset changes.
- Recent transfers.
- Disposal history.
- Maintenance activity history.
- Available audit events.

### D. Reporting Shortcuts

Provide navigation to authorized read-only reporting sections.

Requirements:

- Do not expose create, update, delete, approval, or other modification actions unless explicitly authorized by the backend.
- Do not invent an audit-log API.
- If a suitable audit endpoint is unavailable, document the missing integration.

---

# 13. Shared Dashboard Widgets

Build reusable dashboard widgets under:

`widgets/`

Preserve the existing widget architecture.

Recommended organization:

```text
widgets/
├── dashboard-stats/
│   ├── components/
│   ├── hooks/
│   └── index.ts
│
├── asset-summary/
│   ├── components/
│   ├── hooks/
│   └── index.ts
│
├── maintenance-summary/
│   ├── components/
│   ├── hooks/
│   └── index.ts
│
├── recent-activities/
│   ├── components/
│   ├── hooks/
│   └── index.ts
│
├── pending-approvals/
│   ├── components/
│   ├── hooks/
│   └── index.ts
│
└── charts/
    ├── components/
    ├── hooks/
    └── index.ts
```

Adapt the organization to the existing project without changing the top-level folder structure.

## Required reusable widgets

Implement reusable components for:

1. Statistic card.
2. Statistics grid.
3. Asset status chart.
4. Asset category chart.
5. Department asset summary.
6. Maintenance status chart.
7. Recent activity list.
8. Pending approvals summary.
9. Recent asset records.
10. Quick action panel.
11. Dashboard section heading.
12. Dashboard loading skeleton.
13. Dashboard empty state.
14. Dashboard error state.

Only implement widgets relevant to the actual backend data.

Avoid unnecessary duplication between dashboards.

---

# 14. Centralized Navigation Architecture

Integrate the existing P1 navigation foundation with P2 role-based authorization.

Maintain a single source of truth for navigation.

Recommended location:

`shared/constants/navigation.ts`

Navigation must support:

- Navigation label.
- Route.
- Icon.
- Group.
- Required roles.
- Required permissions, where applicable.
- Active route state.
- Optional nested navigation.

## Role-specific navigation

Prepare navigation for:

### SYSTEM_ADMIN

- Dashboard.
- Assets.
- Departments.
- Employees.
- Maintenance.
- Reports.
- Available authorized administration sections.

### STORE_OFFICER

- Dashboard.
- Acquisitions.
- Purchases.
- Donations.
- Verification records.

### ASSET_OFFICER

- Dashboard.
- Asset registration.
- Asset inventory.
- Assignments.
- Transfers.
- Disposal.
- Asset history.

### DEPARTMENT_CUSTODIAN

- Dashboard.
- My assigned assets.
- Report asset issue.
- Asset condition.
- Maintenance requests.
- Assignment history.

### WORKSHOP_TECHNICIAN

- Dashboard.
- Maintenance requests.
- Inspections.
- Work orders.
- Maintenance history.

### AUTHORIZED_MANAGER

- Dashboard.
- Pending approvals.
- Approval history.
- Transfers.
- Major maintenance.
- Disposal requests.

### AUDITOR

- Dashboard.
- Asset inventory.
- Asset history.
- Transfer history.
- Disposal records.
- Maintenance history.
- Reports.

Important:

These are navigation proposals based on business responsibilities. Validate every item against the actual existing route structure and backend authorization matrix.

Do not expose non-existent pages as working navigation destinations.

Do not invent permissions.

Hide unauthorized navigation entries, but continue enforcing authorization at the route and backend levels.

---

# 15. Dashboard API Integration

Integrate dashboard widgets with the existing API services.

Use:

`services/api-client.ts`

And the existing service integrations:

- `services/asset-service/`
- `services/maintenance-service/`
- `services/reporting-service/`
- `services/auth-service/`

Requirements:

1. Reuse the existing authenticated API client.
2. Use the configured API Gateway.
3. Follow existing DTO definitions.
4. Use correct response types.
5. Respect existing role permissions.
6. Use existing API pagination and filtering conventions.
7. Avoid unnecessary repeated requests.
8. Handle failed API requests independently where appropriate.
9. Avoid exposing confidential tokens.
10. Do not create direct database access from the frontend.

## Data integration policy

For every dashboard widget:

- Identify the actual backend endpoint.
- Identify the response structure.
- Implement a typed service method.
- Implement a reusable query hook where appropriate.
- Connect the widget to the actual returned data.
- Provide loading, empty, and error states.

Do not use hardcoded sample statistics in production dashboards.

If an API is unavailable:

- Display a clear unavailable or unsupported state where appropriate.
- Document the missing endpoint.
- Do not fabricate a successful result.
- Do not modify the backend as part of P3.

## Data refresh

Implement sensible refresh behavior.

Where appropriate:

- Use TanStack Query.
- Configure query keys consistently.
- Avoid excessively frequent polling.
- Refresh data after relevant user navigation or supported actions.
- Avoid unnecessary duplicate requests.

Dashboard statistics must reflect actual backend responses.

---

# 16. Dashboard Visual Design

Use the existing P1 design system.

All dashboards must have a consistent visual identity.

However, their content and information hierarchy must reflect each role's responsibilities.

## Layout requirements

- Consistent page title.
- Optional welcome message.
- Statistics cards.
- Dashboard content grid.
- Chart containers.
- Activity panels.
- Quick actions.
- Appropriate spacing.
- Responsive layout.

## Design requirements

- Professional enterprise interface.
- Clear visual hierarchy.
- Consistent card styling.
- Consistent typography.
- Consistent status badges.
- Readable tables.
- Accessible charts.
- Minimal unnecessary animation.
- No excessive gradients or decorative effects.

Avoid creating seven completely different visual themes.

Use one consistent application design system with role-specific dashboard content.

---

# 17. Landing and Dashboard Interaction

Implement functional navigation between the dashboards and existing application sections.

Verify:

- Logo navigation.
- Sidebar navigation.
- Breadcrumb navigation.
- Quick action links.
- Dashboard section links.
- User menu.
- Logout.
- Active navigation highlighting.
- Browser back and forward navigation.

Ensure every clickable dashboard element performs its advertised action.

Do not create buttons that do nothing.

If a future business workflow has not been implemented, do not make it appear functional. Clearly mark it as unavailable or omit the action.

---

# 18. Responsive Design

All seven dashboards must work across:

- Desktop.
- Laptop.
- Tablet.
- Mobile.

Verify:

### Desktop

- Full sidebar.
- Multiple dashboard columns.
- Readable charts.
- Appropriate content density.

### Tablet

- Collapsible navigation.
- Adapted card grids.
- Responsive chart containers.
- Readable dashboard sections.

### Mobile

- Drawer navigation.
- Stacked statistic cards.
- Responsive charts.
- Compact page headings.
- Readable activity lists.
- Touch-friendly controls.
- No unnecessary horizontal overflow.

Do not simply scale down the desktop design.

Adapt the information hierarchy to smaller screens.

---

# 19. Performance and Code Quality

Follow these standards:

1. Use TypeScript throughout.
2. Avoid unnecessary `any` types.
3. Reuse P1 components.
4. Reuse existing API services.
5. Use Server Components by default where appropriate.
6. Use Client Components only when interaction or client-side state requires them.
7. Avoid fetching the same data repeatedly.
8. Use appropriate query caching.
9. Keep dashboard page components focused.
10. Separate API data retrieval from presentation.
11. Use reusable chart components.
12. Avoid unnecessary dependencies.
13. Avoid unnecessary global state.
14. Preserve the existing architecture.
15. Do not duplicate role and permission logic.

Ensure that dashboard data is not accidentally shared between users with different permissions.

---

# 20. Testing and Verification

Execute comprehensive tests for all seven dashboards.

## 20.1 Landing experience tests

Verify:

- Unauthenticated visitor is redirected to login.
- SYSTEM_ADMIN reaches `/admin`.
- STORE_OFFICER reaches `/store`.
- ASSET_OFFICER reaches `/assets`.
- DEPARTMENT_CUSTODIAN reaches `/custodian`.
- WORKSHOP_TECHNICIAN reaches `/maintenance`.
- AUTHORIZED_MANAGER reaches `/manager`.
- AUDITOR reaches `/auditor`.

Test multiple-role and missing-role scenarios according to the documented policy.

## 20.2 Dashboard tests

For every dashboard, verify:

- Page loads successfully.
- Correct role can access it.
- Unauthorized roles are denied.
- Correct dashboard title is displayed.
- Relevant widgets render.
- API data is displayed correctly.
- Loading state works.
- Empty state works.
- Error state works.
- Quick actions navigate correctly.
- No unauthorized information is exposed.

## 20.3 Navigation tests

Verify:

- Role-specific navigation.
- Active route highlighting.
- Sidebar collapse and expansion.
- Mobile navigation.
- Breadcrumbs.
- User menu.
- Logout.
- Unauthorized links are not exposed as usable navigation.

## 20.4 API integration tests

Verify:

- Correct API endpoints are called.
- Authenticated requests use the existing API client.
- Response DTOs are mapped correctly.
- API failures are handled.
- Empty responses are handled.
- Unauthorized API responses are handled.
- Dashboard widgets do not display fabricated data.

## 20.5 Responsive tests

Test at:

- 1440px desktop.
- 1024px laptop/tablet landscape.
- 768px tablet.
- 390px mobile.

## 20.6 Required commands

Execute:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Also execute the configured end-to-end test command.

Do not disable tests or production build validation to force success.

---

# 21. Documentation Deliverables

Create or update:

```text
docs/
└── frontend/
    ├── dashboard-architecture.md
    ├── role-based-navigation.md
    ├── dashboard-api-integration.md
    └── p3-dashboard-report.md
```

## dashboard-architecture.md

Document:

- Dashboard structure.
- Seven role-specific dashboard responsibilities.
- Shared widgets.
- Layout conventions.
- Data loading strategy.

## role-based-navigation.md

Document:

- Seven roles.
- Role-specific navigation.
- Route mapping.
- Permission requirements.
- Multi-role navigation policy.

## dashboard-api-integration.md

Document:

- Dashboard widgets.
- Actual API endpoints.
- DTOs.
- Query hooks.
- API availability.
- Missing endpoints.
- Data refresh behavior.

Do not document hypothetical integrations as implemented.

---

# 22. Strict Restrictions

During P3:

- Do not modify the backend.
- Do not change API contracts.
- Do not modify Keycloak configuration.
- Do not modify authentication implementation unnecessarily.
- Do not change the P1 design system without a documented reason.
- Do not bypass P2 authorization.
- Do not invent backend endpoints.
- Do not fabricate dashboard statistics.
- Do not create fake activity records.
- Do not introduce outsourced maintenance.
- Do not introduce external garage workflows.
- Do not create additional user roles.
- Do not implement complete asset CRUD workflows.
- Do not implement complete maintenance workflows.
- Do not implement approval processing.
- Do not implement unrelated business features.
- Do not create separate navigation systems for each role.
- Do not replace the approved folder architecture.

P3 is for dashboards, landing experience, and navigation—not the full implementation of every business module.

---

# 23. Definition of Done

## Landing experience

- [ ] Root landing route implemented.
- [ ] Unauthenticated redirect verified.
- [ ] Authenticated redirect verified.
- [ ] Seven role mappings verified.
- [ ] Multiple-role behavior documented and tested.
- [ ] Missing-role behavior handled.

## Role-specific dashboards

- [ ] SYSTEM_ADMIN dashboard implemented.
- [ ] STORE_OFFICER dashboard implemented.
- [ ] ASSET_OFFICER dashboard implemented.
- [ ] DEPARTMENT_CUSTODIAN dashboard implemented.
- [ ] WORKSHOP_TECHNICIAN dashboard implemented.
- [ ] AUTHORIZED_MANAGER dashboard implemented.
- [ ] AUDITOR dashboard implemented.

## Dashboard widgets

- [ ] Reusable statistics cards implemented.
- [ ] Reusable charts implemented.
- [ ] Asset summary widgets implemented.
- [ ] Maintenance summary widgets implemented.
- [ ] Recent activity widgets implemented where supported.
- [ ] Pending approval widgets implemented where supported.
- [ ] Loading states implemented.
- [ ] Empty states implemented.
- [ ] Error states implemented.

## Navigation

- [ ] Centralized navigation configuration updated.
- [ ] Role-specific navigation implemented.
- [ ] Sidebar integration verified.
- [ ] Breadcrumb navigation verified.
- [ ] Quick actions verified.
- [ ] Active route states verified.
- [ ] Unauthorized routes remain protected.

## API integration

- [ ] Actual endpoints inspected.
- [ ] Typed service methods implemented.
- [ ] Dashboard widgets connected to real API data where available.
- [ ] API error handling verified.
- [ ] Missing API capabilities documented.
- [ ] No fabricated production data.

## Quality

- [ ] Responsive design verified.
- [ ] ESLint passes.
- [ ] TypeScript passes.
- [ ] Unit tests pass.
- [ ] Integration tests pass where configured.
- [ ] End-to-end tests pass.
- [ ] Production build passes.
- [ ] Documentation completed.

---

# 24. Final P3 Implementation Report

Create:

`docs/frontend/p3-dashboard-report.md`

The report must include the following.

## A. Implementation Summary

Describe the landing experience, dashboard architecture, and navigation implementation.

## B. Dashboard Completion Matrix

| Role | Route | Dashboard Implemented | API Connected | Navigation Verified | Result |
|---|---|---|---|---|---|
| SYSTEM_ADMIN | `/admin` | | | | |
| STORE_OFFICER | `/store` | | | | |
| ASSET_OFFICER | `/assets` | | | | |
| DEPARTMENT_CUSTODIAN | `/custodian` | | | | |
| WORKSHOP_TECHNICIAN | `/maintenance` | | | | |
| AUTHORIZED_MANAGER | `/manager` | | | | |
| AUDITOR | `/auditor` | | | | |

## C. API Integration Inventory

| Dashboard | Widget | API Endpoint | Connected | Result |
|---|---|---|---|---|
| Admin | | | | |
| Store | | | | |
| Asset Officer | | | | |
| Custodian | | | | |
| Maintenance | | | | |
| Manager | | | | |
| Auditor | | | | |

List unavailable endpoints and any widgets that could not be connected.

## D. Navigation Verification

Document:

- Role-specific navigation.
- Unauthorized navigation behavior.
- Active route behavior.
- Mobile navigation.
- Multiple-role handling.

## E. Responsive Verification

| Viewport | Admin | Store | Asset | Custodian | Maintenance | Manager | Auditor |
|---|---|---|---|---|---|---|---|
| Desktop | | | | | | | |
| Laptop | | | | | | | |
| Tablet | | | | | | | |
| Mobile | | | | | | | |

## F. Testing Summary

| Test Category | Total | Passed | Failed | Skipped |
|---|---:|---:|---:|---:|
| Unit Tests | | | | |
| Landing Tests | | | | |
| Dashboard Tests | | | | |
| Navigation Tests | | | | |
| API Integration Tests | | | | |
| Authorization Tests | | | | |
| Responsive Tests | | | | |
| End-to-End Tests | | | | |
| ESLint | | | | |
| TypeScript | | | | |
| Production Build | | | | |
| **Overall** | | | | |

Calculate the actual results from the test output.

Do not count skipped tests as passed.

Do not claim a dashboard API integration is successful if it was only mocked.

## G. Outstanding Issues

List:

- Failed tests.
- Missing API endpoints.
- Incomplete dashboard widgets.
- Navigation issues.
- Authorization issues.
- Responsive issues.
- Performance concerns.

## H. Final Status

Choose one:

- **COMPLETED:** All required P3 dashboards and navigation are implemented and verified.
- **COMPLETED WITH WARNINGS:** All core dashboards work, but noncritical integrations or issues remain.
- **INCOMPLETE:** Required dashboards or verification steps remain unfinished.
- **BLOCKED:** Backend API availability or another external dependency prevents completion.

## I. Next Phase

Confirm readiness for:

**P4 — Core Business Modules and Operational Workflows.**

---

# 25. Final Execution Instructions

Execute P3 in the following order:

1. Inspect the completed P0, P1, and P2 implementations.
2. Inspect backend API endpoints and response DTOs.
3. Verify the seven role definitions and permissions.
4. Implement the application landing experience.
5. Implement role-based dashboard redirection.
6. Update centralized navigation configuration.
7. Implement shared dashboard widgets.
8. Implement SYSTEM_ADMIN dashboard.
9. Implement STORE_OFFICER dashboard.
10. Implement ASSET_OFFICER dashboard.
11. Implement DEPARTMENT_CUSTODIAN dashboard.
12. Implement WORKSHOP_TECHNICIAN dashboard.
13. Implement AUTHORIZED_MANAGER dashboard.
14. Implement AUDITOR dashboard.
15. Integrate available backend API data.
16. Implement loading, empty, and error states.
17. Verify route protection and navigation.
18. Verify responsive behavior.
19. Execute all required tests.
20. Update documentation.
21. Generate the final P3 implementation report.

**Do not stop after implementing the first dashboard. All seven role-specific dashboards are required.**

Preserve the existing architecture, Keycloak integration, backend contracts, and P1 design system.

The final result must be a complete, responsive, role-aware Asset-ERP landing and dashboard experience ready for:

**P4 — Core Business Modules and Operational Workflows.**