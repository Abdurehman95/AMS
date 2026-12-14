# P2 — ASSET-ERP AUTHENTICATION AND AUTHORIZATION IMPLEMENTATION PROMPT

## 1. Role and Objective

Act as a Senior Next.js Security Engineer, Keycloak Integration Specialist, TypeScript Developer, and Application Security Architect.

Your task is to implement complete authentication and authorization for the Asset-ERP frontend using the existing Keycloak identity and access management infrastructure.

P0 established the frontend project and backend integration inventory.

P1 established the design system, application shell, reusable components, and role-aware navigation foundation.

P2 must connect these foundations to the actual backend authentication and authorization implementation.

### Main objectives

1. Integrate the existing Keycloak server.
2. Implement secure user login.
3. Implement logout.
4. Implement authentication callbacks.
5. Implement secure session management.
6. Implement access-token management.
7. Implement refresh-token handling where supported.
8. Protect authenticated routes.
9. Implement role-based access control.
10. Connect authenticated users to the correct dashboard.
11. Integrate authentication with the existing API Gateway.
12. Handle expired sessions and unauthorized requests.
13. Implement authentication-related error handling.
14. Test all authentication and authorization scenarios.
15. Produce a complete P2 implementation report.

**Do not modify the existing backend authentication configuration or Keycloak realm configuration.**

---

# 2. Existing System Context

Asset-ERP uses:

| Component | Technology |
|---|---|
| Frontend | Next.js App Router |
| Language | TypeScript |
| Authentication Provider | Keycloak |
| Backend Security | Spring Security |
| API Authentication | JWT Bearer Tokens |
| API Gateway | Spring Cloud Gateway |
| Authorization | Keycloak Roles and Backend Security |
| Styling | Tailwind CSS |
| UI Components | shadcn/ui |

The backend is already implemented.

The frontend must integrate with the existing Keycloak realm, client, role configuration, JWT structure, and API Gateway.

Do not introduce another identity provider or create a separate Identity microservice.

---

# 3. Mandatory Pre-Implementation Inspection

Before implementing authentication, inspect the existing frontend, backend, and Keycloak configuration.

Do not assume that the Keycloak configuration follows a default setup.

## 3.1 Inspect existing frontend implementation

Review:

- `package.json`
- `app/layout.tsx`
- `app/(auth)/login/page.tsx`
- `app/(dashboard)/layout.tsx`
- `middleware.ts`
- `instrumentation.ts`
- `services/auth-service/`
- `services/api-client.ts`
- `shared/providers/`
- `shared/hooks/`
- `shared/constants/`
- `shared/layouts/`
- `features/authentication/`
- `docs/frontend/authentication-and-roles.md`
- `docs/frontend/api-integration-inventory.md`

Identify existing authentication-related code.

Reuse existing implementations where appropriate.

Do not create duplicate authentication providers or token management systems.

## 3.2 Inspect backend security configuration

Inspect:

- Spring Security configuration.
- JWT resource server configuration.
- JWT issuer validation.
- JWT audience validation, if configured.
- Role extraction and authority mapping.
- API Gateway security configuration.
- Public and protected API endpoints.
- Method-level authorization annotations.
- CORS configuration.
- Authentication error responses.
- Authorization error responses.

Identify how backend services validate access tokens.

## 3.3 Inspect Keycloak configuration

Inspect the existing:

- Keycloak realm.
- Frontend client.
- Client type.
- Client authentication setting.
- Valid redirect URIs.
- Valid post-logout redirect URIs.
- Web origins.
- Authorization Code Flow settings.
- PKCE requirements.
- Available roles.
- Role mappings.
- Access-token expiration.
- Refresh-token configuration.
- JWT claims.
- Logout endpoint.

Determine whether the existing client supports the intended frontend authentication architecture.

**Do not modify Keycloak configuration.**

If the current client configuration does not support the intended flow, document the exact required configuration changes and request approval rather than silently changing the existing realm or client.

## 3.4 Create an authentication discovery report

Before implementation, document:

- Actual Keycloak URL.
- Actual realm.
- Actual client ID.
- Client type.
- Authentication flow.
- Redirect requirements.
- Logout behavior.
- JWT issuer.
- JWT audience requirements.
- Role claim location.
- Backend role mapping.
- Token expiration behavior.

Never invent configuration values.

---

# 4. Authentication Architecture

Implement authentication using a secure architecture compatible with the existing Next.js application and Keycloak configuration.

## 4.1 Authentication flow

Use the OAuth 2.0 / OpenID Connect Authorization Code Flow with PKCE where supported and appropriate for the existing Keycloak client.

The intended flow is:

1. User opens Asset-ERP.
2. Frontend determines whether an authenticated session exists.
3. Unauthenticated user is redirected to the login experience.
4. User selects the login action.
5. User is redirected to the existing Keycloak login page.
6. Keycloak authenticates the user.
7. Keycloak redirects the user to the registered frontend callback.
8. The application validates the authentication response.
9. The application establishes a secure authenticated session.
10. The application obtains the authenticated user's identity and role information.
11. The application redirects the user to the correct authorized dashboard.

Do not implement a custom password authentication system.

Do not collect or store Keycloak user passwords in the Asset-ERP frontend.

## 4.2 Authentication library

Evaluate the most appropriate maintained authentication integration for the existing Next.js App Router and Keycloak configuration.

Use one authentication implementation.

Do not combine multiple authentication libraries or create competing session management systems.

If Auth.js with its Keycloak provider is compatible with the existing environment, use it.

If it is not compatible, document the reason and select a maintained OIDC implementation that supports the required secure flow.

Document the selected library and actual installed version.

---

# 5. Environment Configuration

Use the existing frontend environment configuration.

Inspect P0's `.env.example` before changing it.

Prepare the variables actually required by the selected authentication implementation.

Example placeholders:

```env
KEYCLOAK_ISSUER_URL=http://localhost:<keycloak-port>/realms/<existing-realm>

KEYCLOAK_CLIENT_ID=<existing-client-id>

KEYCLOAK_CLIENT_SECRET=<server-side-secret-if-required>

AUTH_SECRET=<secure-random-secret>

NEXT_PUBLIC_APP_URL=http://localhost:3000

API_BASE_URL=http://localhost:<gateway-port>
```

These are illustrative variable names, not confirmed existing configuration values.

Use the exact configuration conventions required by the chosen authentication library.

Requirements:

1. Keep confidential credentials server-side.
2. Never expose the Keycloak client secret through `NEXT_PUBLIC_` variables.
3. Never hardcode credentials in source code.
4. Keep `.env` out of Git.
5. Update `.env.example` with placeholders only.
6. Validate required environment variables.
7. Fail clearly when required configuration is missing.
8. Document how to generate secure secrets.
9. Preserve existing backend and Keycloak ports.

Do not commit actual secrets.

---

# 6. Login Implementation

Implement the real login experience using the existing P1 design system.

Location:

`app/(auth)/login/page.tsx`

Authentication functionality should be organized under:

`features/authentication/`

Prepare the appropriate structure, for example:

```text
features/
└── authentication/
    ├── components/
    │   ├── login-button.tsx
    │   ├── logout-button.tsx
    │   └── authentication-status.tsx
    ├── hooks/
    ├── types/
    └── index.ts
```

Use the existing Keycloak login flow.

Requirements:

- Professional login interface.
- Application branding.
- Login action.
- Authentication loading state.
- Authentication error state.
- Clear error messages.
- Proper redirect handling.
- No password storage in frontend code.
- No fake successful login.

If authentication is handled entirely through Keycloak's hosted login page, do not create unnecessary username/password fields in Asset-ERP.

---

# 7. Callback and Authentication Response Handling

Implement the callback mechanism required by the selected authentication library.

The application must correctly handle:

- Successful authentication.
- Invalid authentication response.
- Invalid state.
- Invalid nonce.
- PKCE verification failure.
- User cancellation.
- Expired authentication response.
- Authentication server unavailability.

Validate the authentication response using the selected OIDC implementation.

Do not manually trust URL parameters or accept unverified JWT claims.

Do not log authorization codes, access tokens, refresh tokens, or client secrets.

---

# 8. Secure Session Management

Implement secure session handling.

Prefer a server-managed session or Backend-for-Frontend (BFF) architecture where compatible with the existing Next.js application and Keycloak configuration.

For browser-managed session cookies, apply appropriate security attributes:

- HttpOnly.
- Secure in production.
- SameSite configured appropriately.
- Appropriate expiration.
- Restricted cookie scope.

Requirements:

1. Do not store access tokens or refresh tokens in localStorage.
2. Do not expose confidential tokens to browser JavaScript.
3. Do not store client secrets in client components.
4. Do not use sessionStorage as a replacement for secure session management.
5. Keep authentication logic server-side where possible.
6. Prevent unauthorized access to protected session data.
7. Handle session expiration correctly.
8. Avoid leaking authentication information through URLs or logs.

Document the chosen session architecture.

If the selected authentication library uses a different secure session mechanism, follow its documented security model and explain the implementation.

---

# 9. Token Management

Implement access-token management according to the existing Keycloak and backend configuration.

## 9.1 Access tokens

The application must:

- Obtain tokens through the approved authentication flow.
- Keep confidential tokens server-side where possible.
- Send the access token to protected backend APIs.
- Use the Bearer authentication scheme.
- Avoid exposing tokens in browser logs.
- Avoid persisting tokens in insecure browser storage.

## 9.2 Refresh tokens

Inspect the existing Keycloak refresh-token behavior.

Where refresh tokens are available:

1. Refresh access tokens before or when required by the authentication library.
2. Handle refresh-token expiration.
3. Handle refresh failures.
4. Prevent concurrent refresh operations from creating inconsistent sessions.
5. Respect refresh-token rotation.
6. Avoid reusing invalidated refresh tokens.
7. Terminate the session safely when renewal is no longer possible.

Do not assume refresh tokens are always available.

Do not implement a custom token-refresh mechanism if the chosen authentication library already provides secure refresh handling.

## 9.3 Token validation

Ensure that authentication claims are obtained through a trusted, validated OIDC flow.

Where server-side token validation is required, verify the issuer, signature, expiration, and relevant audience according to the existing Keycloak and backend configuration.

Do not treat an unverified JWT payload as proof of authentication.

---

# 10. Logout Implementation

Implement a complete logout experience.

Logout must:

1. Initiate the application's logout process.
2. Terminate the local authenticated session.
3. Perform Keycloak logout when required by the selected OIDC implementation.
4. Clear authentication cookies and session information.
5. Respect the configured post-logout redirect URI.
6. Redirect the user to the appropriate public page.
7. Prevent accidental reuse of the previous session.

Support logout from the reusable user menu in the application header.

Do not simply navigate to the login page while leaving the authenticated session active.

---

# 11. Protected Routes

Implement route protection for the existing application structure.

Routes include:

```text
app/
├── (auth)/
│   └── login/
│
└── (dashboard)/
    ├── admin/
    ├── store/
    ├── assets/
    ├── custodian/
    ├── maintenance/
    ├── manager/
    └── auditor/
```

Requirements:

1. Unauthenticated users must not access protected dashboard routes.
2. Authenticated users must be checked against the required application role.
3. Users without permission must not access unauthorized pages.
4. Expired sessions must be handled.
5. Authenticated users should not be unnecessarily redirected back to login.
6. Redirect destinations must be validated to prevent open redirects.
7. Protected data must not be exposed during server rendering to unauthorized users.

Use the routing and server-side authorization capabilities supported by the installed Next.js version.

Do not rely exclusively on middleware or client-side checks.

Verify authentication and authorization at the appropriate server-side boundaries.

The backend remains responsible for final authorization enforcement.

---

# 12. Role-Based Access Control (RBAC)

Implement centralized role-based access control.

Asset-ERP has seven existing roles:

| Role | Application Responsibility |
|---|---|
| SYSTEM_ADMIN | System administration and authorized configuration |
| STORE_OFFICER | Purchase and donation records and verification |
| ASSET_OFFICER | Asset registration and lifecycle management |
| DEPARTMENT_CUSTODIAN | Assigned assets and departmental custody responsibilities |
| WORKSHOP_TECHNICIAN | Internal inspection, diagnosis, and maintenance work |
| AUTHORIZED_MANAGER | Approval of authorized transfers, major maintenance, and disposal |
| AUDITOR | Audit and accountability review |

These descriptions provide business context. Actual access permissions must be derived from the backend security implementation and P0 role-permission inventory.

## 12.1 Centralized role definitions

Create or update:

`shared/constants/roles.ts`

Centralize the seven role identifiers.

Use exact role names discovered from Keycloak and backend configuration.

Do not create inconsistent role strings across components.

## 12.2 Role extraction

Create a centralized role extraction utility.

Suggested location:

`features/authentication/`

The utility must:

- Read roles from the actual validated authentication identity.
- Handle the actual Keycloak role claim structure.
- Map the actual backend role representation.
- Avoid trusting client-supplied role information.
- Handle missing or unexpected role claims.
- Avoid silently granting default permissions.

Inspect whether roles are supplied through realm roles, client roles, or another configured claim.

Do not assume the default Keycloak JWT structure.

## 12.3 Permission configuration

Create a centralized permission configuration.

Suggested location:

`shared/constants/permissions.ts`

Where appropriate, define:

- Application permissions.
- Role-to-permission mappings.
- Protected route requirements.
- Navigation visibility requirements.

Use the existing backend authorization matrix as the source of truth.

Do not invent permissions or allow access merely because a route exists.

## 12.4 Authorization utilities

Implement reusable authorization helpers.

Examples:

```text
hasRole()
hasAnyRole()
hasPermission()
canAccessRoute()
```

These helpers must use trusted authenticated identity information.

Use them consistently across:

- Server-side route protection.
- Navigation configuration.
- Page-level authorization.
- Conditional UI rendering.

Frontend authorization is a usability and defense-in-depth mechanism, not a replacement for backend security.

---

# 13. Role-Based Dashboard Redirection

After successful login, redirect the user to the appropriate dashboard based on the authenticated role.

Use the existing routes:

| Role | Dashboard route |
|---|---|
| SYSTEM_ADMIN | `/admin` |
| STORE_OFFICER | `/store` |
| ASSET_OFFICER | `/assets` |
| DEPARTMENT_CUSTODIAN | `/custodian` |
| WORKSHOP_TECHNICIAN | `/maintenance` |
| AUTHORIZED_MANAGER | `/manager` |
| AUDITOR | `/auditor` |

Implement the mapping centrally.

Requirements:

1. Use the authenticated user's actual role.
2. Do not derive roles from user-controlled query parameters.
3. Handle users with multiple roles according to a documented priority or landing-page policy.
4. Handle users with no recognized application role safely.
5. Do not automatically grant SYSTEM_ADMIN.
6. Do not redirect users to unauthorized routes.
7. Validate any requested return URL before using it.

If the backend supports multiple roles per user, preserve that capability.

Document the policy for users with multiple roles.

---

# 14. Role-Aware Navigation Integration

Integrate P2 authentication with the sidebar and header implemented in P1.

Update the existing centralized navigation configuration.

The application must:

- Show navigation items appropriate to the authenticated user.
- Hide navigation items that are not authorized.
- Display the authenticated user's actual identity.
- Display the appropriate role information.
- Support multiple roles where configured.
- Handle missing profile information gracefully.

Do not create separate sidebar implementations for each role.

Do not use navigation visibility as the only authorization mechanism.

A user must not be able to access a protected page simply by manually entering its URL.

---

# 15. Authenticated API Integration

Integrate authentication with:

`services/api-client.ts`

Inspect the existing API Gateway and backend JWT validation requirements.

All protected API requests must use the existing API Gateway.

The integration must:

1. Attach the authenticated access token to protected requests.
2. Use the correct Bearer authorization header.
3. Keep confidential tokens server-side where possible.
4. Handle HTTP 401 responses.
5. Handle HTTP 403 responses.
6. Handle expired sessions.
7. Prevent uncontrolled redirect loops.
8. Avoid exposing tokens in errors.
9. Preserve existing API request and response contracts.

## 15.1 Preferred API communication architecture

Where practical, use a server-side BFF or authenticated server-side request layer so browser code does not need direct access to confidential tokens.

If the application uses Next.js Route Handlers as a BFF:

- Forward requests to the existing API Gateway.
- Attach the server-managed user's access token.
- Restrict forwarded destinations to the configured gateway.
- Avoid creating an unrestricted proxy.
- Preserve backend response status codes and appropriate headers.
- Do not expose internal credentials.
- Handle request bodies and HTTP methods safely.
- Protect state-changing operations against CSRF where required.

Do not create a second API gateway.

If a BFF is not appropriate for the selected authentication library, document the alternative secure API communication architecture.

## 15.2 HTTP 401

When the backend returns 401:

- Determine whether the session can be renewed.
- Attempt supported token renewal when appropriate.
- If renewal fails, terminate the invalid session.
- Redirect to authentication without creating a redirect loop.

## 15.3 HTTP 403

When the backend returns 403:

- Preserve the authenticated session.
- Display an appropriate access-denied response.
- Do not automatically log the user out.
- Do not repeatedly retry the same unauthorized operation.

---

# 16. Authentication User Interface

Use the existing P1 design system.

Implement:

- Login screen.
- Authentication loading state.
- Authentication failure state.
- Session expired notification.
- Access denied page.
- User profile menu.
- Logout confirmation where appropriate.
- Unauthorized access page.
- Account/profile summary where supported by available identity data.

Do not invent user details.

Do not display fake notifications or fake account information.

Use a consistent application appearance across all authentication states.

---

# 17. Error Handling

Implement centralized authentication error handling.

Handle:

- Keycloak unavailable.
- Invalid client configuration.
- Invalid callback.
- Authentication cancelled.
- Session expired.
- Refresh-token failure.
- Invalid token.
- Missing role.
- Unauthorized route.
- Backend 401.
- Backend 403.
- Network failure.
- Invalid redirect destination.

Provide understandable user-facing messages.

Do not expose:

- Client secrets.
- Access tokens.
- Refresh tokens.
- Internal authentication stack traces.
- Sensitive backend information.

Use appropriate server-side logging without logging confidential credentials or tokens.

---

# 18. Security Requirements

Follow these requirements throughout implementation.

1. Use a trusted OIDC authentication flow.
2. Use PKCE where supported and appropriate.
3. Validate authentication state and nonce.
4. Keep confidential credentials server-side.
5. Prefer secure HttpOnly cookies for browser sessions.
6. Never store access or refresh tokens in localStorage.
7. Validate redirect destinations.
8. Protect state-changing requests against CSRF where required.
9. Do not trust client-side role values.
10. Do not rely solely on middleware for authorization.
11. Preserve backend JWT validation.
12. Never bypass Spring Security.
13. Never grant default administrative privileges.
14. Never log authentication secrets.
15. Keep production cookies Secure.
16. Respect appropriate cookie SameSite behavior.
17. Restrict API forwarding to the configured API Gateway.
18. Do not expose confidential backend configuration to the browser.
19. Handle logout and token revocation according to the existing Keycloak configuration.
20. Keep Keycloak and backend authorization authoritative.

---

# 19. Required Folder Organization

Preserve the main P0/P1 architecture.

Organize authentication-related code under the existing directories.

A possible structure is:

```text
frontend/
├── app/
│   ├── (auth)/
│   │   └── login/
│   │       └── page.tsx
│   │
│   ├── (dashboard)/
│   │   ├── layout.tsx
│   │   ├── admin/
│   │   ├── store/
│   │   ├── assets/
│   │   ├── custodian/
│   │   ├── maintenance/
│   │   ├── manager/
│   │   └── auditor/
│   │
│   └── api/
│       └── auth/
│           └── [...auth]/
│
├── features/
│   └── authentication/
│       ├── components/
│       ├── hooks/
│       ├── types/
│       ├── utils/
│       └── index.ts
│
├── services/
│   ├── auth-service/
│   │   ├── auth-config.ts
│   │   ├── session.ts
│   │   └── index.ts
│   └── api-client.ts
│
├── shared/
│   ├── constants/
│   │   ├── roles.ts
│   │   ├── permissions.ts
│   │   └── navigation.ts
│   ├── providers/
│   ├── hooks/
│   └── components/
│
└── middleware.ts
```

This is an organizational reference, not permission to create duplicate authentication implementations.

Adapt file names to the actual selected authentication library and Next.js version.

---

# 20. Testing and Verification

Test the real authentication implementation.

Do not report successful authentication merely because a login button or placeholder page renders.

## 20.1 Authentication tests

Verify:

- Login initiation.
- Keycloak redirect.
- Successful callback.
- Invalid callback handling.
- Invalid state handling.
- Invalid nonce handling.
- Session creation.
- Session retrieval.
- Logout.
- Session expiration.
- Token renewal.
- Refresh failure.

Use a controlled Keycloak test environment or appropriate test fixtures.

Clearly distinguish mocked tests from actual Keycloak integration tests.

## 20.2 Authorization tests

Test all seven roles.

| Role | Expected route |
|---|---|
| SYSTEM_ADMIN | `/admin` |
| STORE_OFFICER | `/store` |
| ASSET_OFFICER | `/assets` |
| DEPARTMENT_CUSTODIAN | `/custodian` |
| WORKSHOP_TECHNICIAN | `/maintenance` |
| AUTHORIZED_MANAGER | `/manager` |
| AUDITOR | `/auditor` |

For each role, verify:

- Correct landing page.
- Authorized route access.
- Unauthorized route denial.
- Correct navigation visibility.
- Correct user identity display.
- Correct handling of multiple roles, if supported.

Use the actual P0 role-permission matrix to determine which routes and operations are authorized.

## 20.3 Security tests

Verify:

- Unauthenticated users cannot access protected routes.
- Users cannot gain access by manually entering unauthorized URLs.
- Client-side role manipulation does not grant authorization.
- Access tokens are not stored in localStorage.
- Confidential credentials are not exposed in browser bundles.
- Session cookies have appropriate security attributes.
- Invalid redirect destinations are rejected.
- HTTP 401 is handled correctly.
- HTTP 403 does not incorrectly terminate the session.
- Logout terminates the local session and performs the configured identity-provider logout.

## 20.4 API integration tests

Verify:

- Authenticated requests include the expected Bearer token.
- The API Gateway receives authenticated requests.
- Expired tokens are handled.
- Unauthorized responses are handled.
- API errors do not expose confidential information.

Do not create or modify production business records during testing.

## 20.5 Required commands

Execute:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Execute the configured end-to-end test command as well.

Fix all implementation errors.

Do not disable build checks to force a successful build.

---

# 21. Documentation Deliverables

Create or update:

```text
docs/
└── frontend/
    ├── authentication-and-roles.md
    ├── keycloak-integration.md
    ├── session-and-token-management.md
    ├── authorization-architecture.md
    └── p2-authentication-report.md
```

## keycloak-integration.md

Document:

- Keycloak integration architecture.
- Realm and client identification.
- Authentication flow.
- Redirect configuration.
- Logout configuration.
- Environment variables.
- Required external configuration changes, if any.

Never include real client secrets or tokens.

## session-and-token-management.md

Document:

- Session architecture.
- Cookie strategy.
- Access-token handling.
- Refresh-token behavior.
- Session expiration.
- Logout behavior.
- Error handling.

## authorization-architecture.md

Document:

- Seven application roles.
- Actual role claim structure.
- Role extraction.
- Permission mapping.
- Protected routes.
- Role-based dashboard redirection.
- Backend authorization responsibilities.

## authentication-and-roles.md

Update the P0 documentation to reflect the actual implemented behavior.

Do not leave conflicting or outdated authentication descriptions.

---

# 22. Strict Restrictions

During P2:

- Do not modify the backend.
- Do not modify Spring Security.
- Do not change JWT validation rules.
- Do not modify Keycloak realm configuration.
- Do not modify existing Keycloak users.
- Do not modify Keycloak roles.
- Do not create a separate Identity microservice.
- Do not create a custom password authentication system.
- Do not store confidential tokens in localStorage.
- Do not expose client secrets.
- Do not invent role permissions.
- Do not bypass API Gateway.
- Do not change the P0/P1 folder architecture.
- Do not implement unrelated business features.
- Do not create fake successful authentication.
- Do not weaken security to make tests pass.

If configuration changes are necessary in Keycloak, document the exact required changes and wait for explicit approval before applying them.

---

# 23. Definition of Done

### Keycloak integration

- [x] Existing Keycloak configuration inspected.
- [x] Correct authentication library selected.
- [x] Authentication Code Flow implemented.
- [x] PKCE implemented where supported and appropriate.
- [x] Callback handling implemented.
- [ ] Login works against the configured Keycloak environment.
- [ ] Logout works against the configured Keycloak environment.

### Session and token management

- [x] Secure session established.
- [x] Secure cookie behavior verified.
- [x] Access-token handling implemented.
- [x] Refresh-token handling implemented where supported.
- [x] Session expiration handled.
- [x] Refresh failures handled.
- [x] No confidential token storage in localStorage.
- [x] No exposed client secrets.

### Authorization

- [x] Seven roles mapped correctly.
- [x] Actual Keycloak role claims inspected.
- [x] Role extraction implemented.
- [x] Permission configuration centralized.
- [x] Protected routes implemented.
- [x] Unauthorized routes rejected.
- [x] Role-based dashboard redirection implemented.
- [x] Role-aware navigation integrated.
- [x] Backend authorization preserved.

### API integration

- [x] Authenticated API requests supported.
- [x] Bearer token integration verified.
- [ ] API Gateway connectivity verified.
- [x] HTTP 401 handling implemented.
- [x] HTTP 403 handling implemented.
- [x] Token expiration behavior verified.

### Quality and documentation

- [x] ESLint passes.
- [x] TypeScript passes.
- [x] Unit tests pass.
- [x] Authentication integration tests completed.
- [x] Authorization tests completed.
- [x] Security tests completed.
- [x] Production build passes.
- [x] Documentation updated.
- [x] P2 completion report created.

---

# 24. Final P2 Implementation Report

Create:

`docs/frontend/p2-authentication-report.md`

Include the following sections.

## A. Implementation Summary

Describe the completed Keycloak integration and authentication architecture.

## B. Authentication Configuration

Document the actual:

- Authentication library.
- Keycloak realm.
- Client identifier.
- Authentication flow.
- Redirect configuration.
- Logout configuration.

Do not reveal confidential values.

## C. Session and Token Management

Explain:

- Session implementation.
- Cookie security.
- Access-token handling.
- Refresh-token behavior.
- Expiration handling.

## D. Role and Authorization Results

| Role | Login | Correct Redirect | Authorized Access | Unauthorized Access Denied |
|---|---|---|---|---|
| SYSTEM_ADMIN | | | | |
| STORE_OFFICER | | | | |
| ASSET_OFFICER | | | | |
| DEPARTMENT_CUSTODIAN | | | | |
| WORKSHOP_TECHNICIAN | | | | |
| AUTHORIZED_MANAGER | | | | |
| AUDITOR | | | | |

Report actual test results.

## E. Security Verification

List each security check and its actual result.

## F. Test Summary

| Test Category | Total | Passed | Failed | Skipped |
|---|---:|---:|---:|---:|
| Unit Tests | | | | |
| Authentication Tests | | | | |
| Authorization Tests | | | | |
| API Integration Tests | | | | |
| Security Tests | | | | |
| End-to-End Tests | | | | |
| **Overall** | | | | |

Calculate the actual totals from the test output.

Do not count skipped tests as passed.

Distinguish mocked authentication tests from tests performed against a real Keycloak environment.

## G. Outstanding Issues

Document all:

- Failed tests.
- Missing Keycloak configuration.
- Integration blockers.
- Security concerns.
- Unsupported behavior.

## H. Final Status

Choose one:

- **COMPLETED:** Required authentication and authorization behavior is implemented and verified.
- **COMPLETED WITH WARNINGS:** Core functionality works, but noncritical issues remain.
- **INCOMPLETE:** Required functionality or tests remain unfinished.
- **BLOCKED:** External Keycloak configuration or infrastructure prevents verification.

## I. Next Phase

Confirm readiness for:

**P3 — Role-Based Dashboards and Core Frontend Modules.**

---

# 25. Final Execution Instructions

Execute the implementation in this order:

1. Inspect P0 and P1 frontend implementations.
2. Inspect the actual backend security configuration.
3. Inspect the existing Keycloak configuration.
4. Document the authentication architecture.
5. Select the compatible authentication library.
6. Configure server-side authentication.
7. Implement login and callback handling.
8. Implement secure session management.
9. Implement token management and refresh behavior.
10. Implement logout.
11. Implement protected routes.
12. Implement centralized role extraction and authorization.
13. Implement role-based dashboard redirection.
14. Integrate role-aware navigation.
15. Integrate authenticated API communication.
16. Implement authentication error handling.
17. Execute authentication, authorization, and security tests.
18. Run lint, type checking, and production build.
19. Update documentation.
20. Produce the final P2 implementation report.

**Do not stop after creating the login page.** Implement and verify the complete authentication and authorization flow.

Preserve the existing backend, Keycloak configuration, P0 architecture, and P1 design system.

The final result must be a secure, fully integrated authentication and authorization foundation ready for:

**P3 — Role-Based Dashboards and Core Frontend Modules.**