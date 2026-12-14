# Asset-ERP Frontend Folder Structure

```text
frontend/
├── app/
│   ├── (auth)/login/page.tsx        # P0 Keycloak PKCE login placeholder
│   ├── (dashboard)/
│   │   ├── admin/page.tsx           # SYSTEM_ADMIN workspace placeholder
│   │   ├── assets/page.tsx          # ASSET_OFFICER workspace placeholder
│   │   ├── auditor/page.tsx         # AUDITOR workspace placeholder
│   │   ├── custodian/page.tsx       # DEPARTMENT_CUSTODIAN workspace placeholder
│   │   ├── maintenance/page.tsx     # WORKSHOP_TECHNICIAN workspace placeholder
│   │   ├── manager/page.tsx         # AUTHORIZED_MANAGER workspace placeholder
│   │   └── store/page.tsx           # STORE_OFFICER workspace placeholder
│   ├── globals.css                  # Tailwind CSS v4 + shadcn theme CSS variables
│   ├── layout.tsx                   # Root HTML, fonts, and AppProviders
│   ├── not-found.tsx                # 404 page
│   └── page.tsx                     # Root landing entry page
├── components/ui/                   # shadcn/ui base-nova primitives (button, card, badge)
├── entities/                        # API-facing TypeScript domain contracts
│   ├── approval/model/approval.types.ts
│   ├── asset/{index.ts,model/asset.types.ts}
│   ├── assignment/model/assignment.types.ts
│   ├── department/model/department.types.ts
│   ├── employee/model/              # Reserved for employee/custodian lookup models
│   ├── maintenance/model/maintenance.types.ts
│   └── transfer/model/transfer.types.ts
├── features/                        # Modular feature slices (authentication + business modules)
├── lib/utils.ts                     # shadcn utility helper
├── processes/                       # Multi-step business workflow slices
├── public/{images,icons,logos}/     # Static media assets
├── scripts/                         # Frontend development utility scripts
├── services/                        # Centralized API Gateway & Keycloak OIDC clients
│   ├── api-client.ts
│   ├── asset-service/index.ts
│   ├── auth-service/{index.ts,keycloak.config.ts}
│   ├── maintenance-service/index.ts
│   ├── reporting-service/index.ts
│   └── types/api.types.ts
├── shared/                          # Reusable providers, constants, components, hooks, utils
│   ├── components/PlaceholderPageShell.tsx
│   ├── constants/{env.ts,roles.ts}
│   ├── providers/{AppProviders.tsx,QueryProvider.tsx}
│   └── {hooks,layouts,types,utils}/
├── tests/
│   ├── setup.ts
│   ├── unit/{api-client.test.ts,home-page.test.tsx}
│   ├── integration/
│   └── e2e/smoke.spec.ts
├── widgets/                         # Reusable dashboard widget directories
├── .env.example
├── .gitignore
├── components.json
├── eslint.config.mjs
├── instrumentation.ts
├── next.config.ts
├── package.json
├── package-lock.json
├── playwright.config.ts
├── proxy.ts                         # Next.js 16 replacement for deprecated middleware.ts
├── README.md
├── tsconfig.json
└── vitest.config.ts
```

