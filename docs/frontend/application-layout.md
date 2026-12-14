# Asset-ERP Application Layout Architecture

## 1. Layout Hierarchy
1. **Root Layout (`frontend/app/layout.tsx`):**
   - Loads `Geist` and `Geist_Mono` fonts via `next/font/google`.
   - Wraps the entire application in `AppProviders` (`ThemeProvider` -> `QueryProvider` -> `TooltipProvider`).
2. **Authentication Layout (`frontend/app/(auth)/layout.tsx`):**
   - Minimal header (`Asset-ERP` home link + `ThemeToggle`) and centered `<main>` container for `/login` without dashboard sidebar chrome.
3. **Dashboard Layout (`frontend/app/(dashboard)/layout.tsx`):**
   - Wraps `/admin`, `/store`, `/assets`, `/custodian`, `/maintenance`, `/manager`, and `/auditor` in the shared `AppShell`.

## 2. AppShell (`frontend/shared/layouts/app-shell/app-shell.tsx`)
- Renders an accessible **Skip to main content** link (`#main-content`).
- Composes `AppSidebar` (persistent/collapsible on `md+`, `Sheet` drawer on `< md`) + `AppHeader` + `<main id="main-content" className="min-w-0 flex-1">`.
- Enforces `overflow-x-hidden` on the outer shell and `min-w-0` on the flex content column so tables and cards never cause full-page horizontal overflow.

## 3. Sidebar (`frontend/shared/layouts/sidebar/`)
- Displays Asset-ERP brand mark and title.
- Renders collapsible navigation groups via `SidebarNavigation` with active route indication (`aria-current="page"`) and tooltips when collapsed to icon-rail mode.

## 4. Header (`frontend/shared/layouts/header/app-header.tsx`)
- Mobile navigation drawer trigger (`< md`) and desktop sidebar collapse/expand button (`md+`).
- Auto-derived `AppBreadcrumbs`.
- Disabled search button placeholder (reserved for P3+), notifications dropdown without fake unread counts, `ThemeToggle`, and P1 Role Preview menu (replaced in P2 by Keycloak user profile).

## 5. Page Layout (`frontend/shared/layouts/page-layout/`)
- `PageContainer`: centered container (`max-w-(--page-max-width)`) with consistent responsive padding (`px-4 py-6 sm:px-6 lg:px-8`).
- `PageHeader`: standardized `<h1>` title, optional semantic role `Badge`, description, optional breadcrumbs, and `actions` slot.

