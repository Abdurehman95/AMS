# Asset-ERP UI Component Catalog

## 1. Installed shadcn/ui Primitives (`frontend/components/ui/`)
Style preset: `base-nova` (`@base-ui/react` primitives + Tailwind CSS v4).

- **General UI:** `button`, `input`, `textarea`, `select`, `checkbox`, `radio-group`, `switch`, `badge`, `avatar`, `separator`, `skeleton`
- **Layout & Overlays:** `card`, `dialog`, `sheet`, `dropdown-menu`, `popover`, `tabs`, `tooltip`, `breadcrumb`, `scroll-area`
- **Data & Feedback:** `table`, `alert`, `alert-dialog`

## 2. Shared Application Components (`frontend/shared/components/`)

| Group | Component | Path | Responsibility & Key Props |
| --- | --- | --- | --- |
| `ui` | `ThemeToggle` | `shared/components/ui/theme-toggle.tsx` | Accessible dropdown switcher for Light, Dark, and System theme |
| `navigation` | `AppBreadcrumbs` | `shared/components/navigation/app-breadcrumbs.tsx` | Renders `Breadcrumb` trail from `BreadcrumbEntry[]` (`label`, optional `href`) |
| `data-display` | `StatusBadge` | `shared/components/data-display/status-badge.tsx` | Semantic status indicator combining icon + label (`neutral`, `info`, `success`, `warning`, `danger`) |
| `data-display` | `StatCard` | `shared/components/data-display/stat-card.tsx` | Metric card with `title`, `value`, `description`, `icon`, and `loading` skeleton state |
| `data-display` | `DataTable` & `PaginationControls` | `shared/components/data-display/data-table.tsx` | Typed table wrapper handling `loading`, `error` + `onRetry`, empty state, horizontal mobile scroll, and page controls |
| `data-display` | `ResponsiveCardGrid` | `shared/components/data-display/responsive-card-grid.tsx` | Responsive 2-, 3-, or 4-column card grid |
| `forms` | `SearchInput` | `shared/components/forms/search-input.tsx` | Controlled search field with icon, `aria-label`, and clear button |
| `forms` | `FilterToolbar` | `shared/components/forms/filter-toolbar.tsx` | Responsive filter bar with right-aligned `actions` slot |
| `forms` | `FormField` | `shared/components/forms/form-field.tsx` | Accessible label (`htmlFor`), required indicator, `hint`, and `role="alert"` validation error |
| `feedback` | `LoadingState`, `EmptyState`, `ErrorState`, `FeedbackBanner` | `shared/components/feedback/*` | Standardized loading skeleton, dashed empty state, destructive alert with retry + `correlationId`, and semantic banners |
| `overlays` | `ConfirmationDialog` | `shared/components/overlays/confirmation-dialog.tsx` | Reusable `AlertDialog` confirmation modal supporting `destructive` variant |

## 3. Widget Foundations (`frontend/widgets/`)
- `StatsOverviewGrid`, `AssetSummaryWidget`, `MaintenanceSummaryWidget`, `RecentActivitiesWidget`, `PendingApprovalsWidget`, and `ChartCardContainer` provide consistent empty/loading widget containers without hardcoded fake backend records.

