# Asset-ERP Frontend Design System

All design tokens are centralized in [globals.css](../../frontend/app/globals.css) as CSS custom properties and mapped into Tailwind CSS v4 via `@theme inline`. No component hardcodes unrelated brand palettes.

> **Palette Note:** Because no separate official Asset-ERP brand styleguide exists in the repository, these tokens establish a clean, high-contrast proposed enterprise Slate & Navy palette that can be adjusted centrally in `frontend/app/globals.css`.

## 1. Semantic Color Tokens (Exact HEX Values)

| Token (`CSS Var`) | Light Mode | Dark Mode | Usage |
| --- | --- | --- | --- |
| `--background` | `#f8fafc` | `#090d16` | Page canvas background |
| `--surface` / `--card` | `#ffffff` | `#0f172a` | Cards, header, elevated containers |
| `--foreground` | `#0f172a` | `#f8fafc` | Primary readable body & heading text |
| `--primary` | `#1e3a8a` | `#3b82f6` | Primary actions, active sidebar highlight |
| `--primary-foreground` | `#ffffff` | `#090d16` | Text on primary actions |
| `--secondary` | `#e2e8f0` | `#1e293b` | Supporting buttons and secondary surfaces |
| `--muted` | `#f1f5f9` | `#1e293b` | Subtle container fills |
| `--muted-foreground` | `#475569` | `#94a3b8` | Secondary descriptions & metadata |
| `--border` | `#e2e8f0` | `#1e293b` | Dividers, cards, table rules |
| `--success` | `#15803d` | `#22c55e` | Verified / active / approved status |
| `--warning` | `#b45309` | `#f59e0b` | Pending confirmation / approval / caution |
| `--destructive` | `#dc2626` | `#ef4444` | Errors, rejected / disposed states, delete confirmations |
| `--info` | `#0369a1` | `#38bdf8` | Informational banners & badges |

Chart tokens (`--chart-1` .. `--chart-5`) derive directly from these semantic tokens for Light and Dark consistency.

## 2. Typography
- **Font Families:** Next.js `Geist` (`--font-geist-sans`) for UI & headings and `Geist_Mono` (`--font-geist-mono`) for asset tags, route paths, correlation IDs, and numeric metrics.
- **Hierarchy:**
  - Page Titles (`PageHeader`): `text-2xl sm:text-3xl font-semibold tracking-tight`
  - Section / Card Titles (`CardTitle`): `text-base font-medium` / `text-lg font-semibold`
  - Body & Table Text: `text-sm` (`14px`)
  - Labels: `text-sm font-medium leading-none`
  - Supporting / Metadata Text: `text-xs text-muted-foreground`

## 3. Spacing, Radius & Layout Tokens
- `--sidebar-width`: `16rem` (`256px` expanded desktop)
- `--sidebar-collapsed-width`: `4.25rem` (`68px` collapsed icon rail)
- `--header-height`: `3.75rem` (`60px` sticky application header)
- `--page-max-width`: `80rem` (`1280px` centered page container)
- `--radius`: `0.5rem` (`8px` base; derived `sm`, `md`, `lg`, `xl`, `2xl`)
- **Elevation:** Flat borders (`border-border`) with minimal shadow reserved for popovers, dropdowns, and modal overlays (`shadow-md`/`shadow-lg`).

## 4. Theme Behavior
`ThemeProvider` (`frontend/shared/providers/ThemeProvider.tsx`) uses `useSyncExternalStore` to support `"light"`, `"dark"`, and `"system"` modes persisted under `localStorage["asseterp-theme"]`, toggling `.dark` on `<html>` without hydration mismatch.

