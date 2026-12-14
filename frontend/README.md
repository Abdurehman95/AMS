# Asset-ERP Frontend

Next.js (App Router, TypeScript, Tailwind CSS v4, shadcn/ui) frontend application for **Asset-ERP — Integrated Fixed Asset and Workshop Management System**.

## Prerequisites

- **Node.js:** `22.x` (tested on `v22.19.0`)
- **npm:** `10.x` (tested on `10.9.3`)
- Running Asset-ERP backend stack (`docker compose up -d` from repository root)

## Local Setup

1. Create a local environment file from `.env.example` (never commit `.env*`):
   - **Windows PowerShell:** `Copy-Item .env.example .env.local`
   - **Linux / macOS:** `cp .env.example .env.local`
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server (`http://localhost:3000`):
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start Next.js development server
- `npm run build` — Build production bundle
- `npm run start` — Serve production build
- `npm run lint` — Run ESLint across `frontend/`
- `npm run typecheck` — Run TypeScript strict type checking (`tsc --noEmit`)
- `npm test` — Run Vitest unit/integration tests
- `npm run test:e2e` — Run Playwright end-to-end tests

## Architecture Documentation

See [docs/frontend/](../docs/frontend/configuration.md) for architecture, API integration inventory, role matrix, and P0 setup report.
