# Asset-ERP Frontend Configuration

## 1. Runtime & Package Manager
- **Node.js:** `v22.19.0`
- **npm:** `10.9.3`
- **Package Name:** `frontend` (`0.1.0`, private)
- **Root Directory:** `frontend/` (standalone Next.js application; `src/` directory disabled)

## 2. Installed Technology Stack (`frontend/package.json`)

| Category | Package | Installed Spec / Version | Purpose |
| --- | --- | --- | --- |
| Framework | `next` | `16.5.1` | App Router, SSR/RSC, routing proxy |
| UI Runtime | `react`, `react-dom` | `19.3.1` | React 19 UI rendering |
| Language | `typescript` | `^5` (`strict: true`) | Strict TypeScript checking (`@/*` alias) |
| Styling | `tailwindcss`, `@tailwindcss/turbopack` | `4.3.3` | Tailwind CSS v4 with Turbopack CSS loader |
| UI Primitives | `shadcn`, `@base-ui/react`, `class-variance-authority`, `tw-animate-css`, `cn` | `4.24.1` / `1.9.0` / `0.7.1` / `1.4.0` / `0.5.2` | `shadcn/ui` (`base-nova` style) reusable components |
| Icons | `lucide-react` | `^1.91.0` | Iconography |
| Forms & Validation | `react-hook-form`, `@hookform/resolvers`, `zod` | `^7.93.0` / `^7.0.16` / `^4.6.7` | Typed schema validation and forms |
| HTTP & Server State | `axios`, `@tanstack/react-query` | `^1.22.0` / `^5.108.7` | API Gateway client & server-state caching |
| Charts | `recharts` | `^3.11.3` | Dashboard visualizations (P1+) |
| Unit / Integration Testing | `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `vite-tsconfig-paths` | `^5.1.2` / `^6.3.1` / `^29.1.1` / `^16.3.3` / `^8.0.0` / `^14.6.15` / `^6.1.1` | Component and API-client unit/integration tests |
| E2E Testing | `@playwright/test` | `^1.66.0` | End-to-end browser verification |
| Linting | `eslint`, `eslint-config-next` | `^10` / `16.5.1` | Next.js Core Web Vitals & TypeScript ESLint rules |

## 3. Compatibility & Convention Decisions
1. **Next.js 16 `proxy.ts` vs `middleware.ts`:** Next.js `16.5.1` deprecated `middleware.ts` in favor of `proxy.ts` (`export function proxy(...)`, Node.js runtime). Per P0 §6 instructions, `frontend/proxy.ts` is used as the single routing/auth proxy entry point without creating a competing `middleware.ts` file.
2. **Tailwind CSS v4 & `next.config.ts`:** `create-next-app` (`app-tw`) configures `@tailwindcss/turbopack` directly in `frontend/next.config.ts`, so a separate `postcss.config.mjs` is omitted to avoid redundant unreferenced PostCSS plugins.
3. **Node Types Upgrade:** `@types/node` was set to `^22` (`^22.20.8`) to align with Node `v22.19.0` and satisfy `vitest@5.1.2` peer requirements cleanly.

## 4. Environment Variables (`frontend/.env.example`)

| Variable | Exposure | Default / Example Value | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Public (browser) | `http://localhost:8080` | Spring Cloud Gateway base URL |
| `NEXT_PUBLIC_KEYCLOAK_URL` | Public (browser) | `http://localhost:8180` | Keycloak base URL |
| `NEXT_PUBLIC_KEYCLOAK_REALM` | Public (browser) | `asset-erp` | Keycloak realm (`asset-erp`) |
| `NEXT_PUBLIC_KEYCLOAK_CLIENT_ID` | Public (browser) | `asset-erp-web` | Public OIDC PKCE client ID (`asset-erp-web`) |
| `KEYCLOAK_URL` | Server-only | `http://localhost:8180` | Server-side Keycloak reference |
| `KEYCLOAK_REALM` | Server-only | `asset-erp` | Server-side realm reference |
| `KEYCLOAK_CLIENT_ID` | Server-only | `asset-erp-web` | Server-side client reference |

No client secrets are placed in `NEXT_PUBLIC_` variables; `asset-erp-internal` credentials belong strictly to backend services.

