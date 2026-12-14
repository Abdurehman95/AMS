# P1 — ASSET-ERP FRONTEND FOUNDATION & DESIGN SYSTEM IMPLEMENTATION PROMPT

## 1. Role and Objective

Act as a Senior Frontend Architect, Next.js Engineer, UI/UX Designer, and Design System Engineer.

Your task is to implement the complete frontend foundation and reusable design system for **Asset-ERP — Integrated Fixed Asset and Workshop Management System**.

P0 has already established the Next.js project, folder structure, configuration, backend discovery, and initial API integration documentation.

Your responsibility in P1 is to transform that foundation into a professional, consistent, responsive, and maintainable enterprise frontend.

The result must provide a reusable visual and architectural foundation for all subsequent frontend implementation phases.

### Main objectives

1. Establish the Asset-ERP visual identity.
2. Create a consistent design system.
3. Configure global typography, colors, spacing, and themes.
4. Initialize and organize shadcn/ui components.
5. Implement the main application layout.
6. Create reusable sidebar and header components.
7. Establish responsive navigation.
8. Implement reusable UI components.
9. Prepare role-aware navigation configuration.
10. Create reusable page layouts and content containers.
11. Establish loading, error, empty, and success states.
12. Verify accessibility and responsive behavior.
13. Test the entire foundation.
14. Document the completed design system.

**Do not implement the full business dashboards or backend-connected business features in this phase.**

---

## 2. Project Context

Asset-ERP is an Integrated Fixed Asset and Workshop Management System.

The frontend stack established in P0 is:

| Component | Technology |
|---|---|
| Framework | Next.js App Router |
| Language | TypeScript |
| Styling | Tailwind CSS |
| UI Components | shadcn/ui |
| Forms | React Hook Form |
| Validation | Zod |
| API Client | Axios or Fetch |
| Server State | TanStack Query |
| Authentication | Keycloak integration |
| Charts | Recharts |
| Icons | Lucide React |
| Testing | Vitest, React Testing Library, Playwright |

Preserve the actual installed package versions and configuration from P0.

Do not reinitialize the project or replace its existing architecture.

---

## 3. Mandatory Pre-Implementation Inspection

Before making changes, inspect the existing frontend project.

Review:

- `package.json`
- `tsconfig.json`
- `next.config.ts`
- `eslint.config.mjs`
- `app/layout.tsx`
- `app/globals.css`
- `app/page.tsx`
- `components` or existing shared component directories, if present
- `shared/`
- `features/`
- `services/`
- `widgets/`
- Existing providers.
- Existing testing configuration.
- P0 frontend documentation.
- Backend API integration inventory.
- Authentication and role documentation.

Verify that the folder structure established in P0 is preserved.

Do not create duplicate components, providers, themes, API clients, or configuration files.

If P0 has incomplete functionality, identify the issue and address only what is necessary for the P1 foundation.

---

# 4. Design System Architecture

Establish a centralized design system for Asset-ERP.

All application pages and reusable components must follow the same visual standards.

The design system must define:

- Color palette.
- Typography.
- Spacing.
- Layout dimensions.
- Border radius.
- Shadows.
- Component sizes.
- Interactive states.
- Responsive breakpoints.
- Light and dark theme behavior, if supported.
- Accessibility conventions.

Avoid styling each page independently.

Use centralized design tokens and reusable components.

## 4.1 Color System

Establish semantic color tokens.

At minimum, define:

| Token | Purpose |
|---|---|
| Primary | Main application identity and primary actions |
| Secondary | Supporting interface elements |
| Background | Application background |
| Surface | Cards, panels, and elevated surfaces |
| Foreground | Main text |
| Muted | Secondary text |
| Border | Dividers and component borders |
| Success | Successful operations |
| Warning | Warnings and pending attention |
| Destructive | Errors and destructive actions |
| Info | Informational messages |

Requirements:

1. Use CSS variables for design tokens.
2. Integrate the variables with Tailwind CSS.
3. Ensure sufficient text contrast.
4. Use semantic colors consistently.
5. Avoid hardcoding unrelated colors across components.
6. Ensure charts and status indicators use consistent semantic colors.
7. Support the selected theme consistently.

Do not invent an official Asset-ERP brand color palette.

First inspect existing project branding and any approved design references.

If no official palette exists, establish a professional proposed palette, document its exact HEX values, and make it easy to change centrally.

## 4.2 Typography

Establish a consistent typography hierarchy.

Define:

- Display text.
- Page titles.
- Section headings.
- Subsection headings.
- Body text.
- Secondary text.
- Labels.
- Table text.
- Small supporting text.

Use a professional, readable font suitable for an enterprise management application.

If an external font is used, configure it through an appropriate Next.js font integration and provide a reliable fallback.

Avoid excessive font sizes, inconsistent weights, and unnecessary decorative typography.

## 4.3 Spacing and Layout Tokens

Establish reusable values for:

- Page padding.
- Sidebar width.
- Header height.
- Content width.
- Card padding.
- Form spacing.
- Table spacing.
- Component gaps.
- Responsive margins.

The design system should provide a consistent experience across all role-based application pages.

## 4.4 Border Radius and Shadows

Define consistent styles for:

- Buttons.
- Cards.
- Inputs.
- Dialogs.
- Dropdowns.
- Tables.
- Sidebar.
- Popovers.

Avoid excessive shadows, gradients, glass effects, and unnecessary animations.

Prioritize usability and visual clarity.

---

# 5. Tailwind CSS and shadcn/ui Configuration

Verify the existing Tailwind CSS installation and configure it according to the installed version.

Establish the integration between:

- Tailwind CSS.
- CSS variables.
- shadcn/ui.
- Global theme tokens.

Configure shadcn/ui with a consistent component styling convention.

Create a centralized component organization under:

`shared/components/`

Organize reusable components into logical groups, for example:

```text
shared/
└── components/
    ├── ui/
    ├── forms/
    ├── tables/
    ├── feedback/
    ├── navigation/
    └── overlays/
```

Do not move the established main folders.

Use shadcn/ui as the foundation for reusable components, customizing only where necessary to match the Asset-ERP design system.

## Required base components

Prepare and verify reusable components for:

### General UI

- Button.
- Input.
- Textarea.
- Select.
- Checkbox.
- Radio group.
- Switch.
- Badge.
- Avatar.
- Separator.
- Skeleton.

### Layout

- Card.
- Dialog.
- Sheet.
- Dropdown menu.
- Popover.
- Tabs.
- Tooltip.
- Breadcrumb.
- Scroll area.

### Data presentation

- Table.
- Pagination.
- Status badge.
- Empty state.
- Loading state.
- Error state.
- Statistic card.

### Feedback

- Alert.
- Alert dialog.
- Toast or notification.
- Confirmation dialog.
- Form validation message.

Only install components that are useful to the application foundation.

Do not generate unnecessary components simply to increase the component count.

---

# 6. Main Application Shell

Implement the reusable application shell.

The shell must be located under:

`shared/layouts/`

Recommended organization:

```text
shared/
└── layouts/
    ├── app-shell/
    │   ├── app-shell.tsx
    │   └── index.ts
    ├── sidebar/
    │   ├── app-sidebar.tsx
    │   ├── sidebar-navigation.tsx
    │   └── index.ts
    ├── header/
    │   ├── app-header.tsx
    │   └── index.ts
    ├── page-layout/
    │   ├── page-container.tsx
    │   └── page-header.tsx
    └── index.ts
```

Adapt the exact file organization where appropriate without changing the main folder architecture.

## 6.1 Sidebar

Create a professional enterprise sidebar.

It must support:

- Application logo.
- Application name.
- Navigation groups.
- Navigation items.
- Icons.
- Active route indication.
- Collapsible groups.
- Expanded and collapsed modes.
- Mobile drawer behavior.
- Role-based navigation configuration.

The sidebar should be reusable across all seven user roles.

Avoid hardcoding different sidebar implementations for every role.

Use centralized navigation configuration.

## 6.2 Header

Create a reusable application header.

It should support:

- Sidebar toggle.
- Breadcrumb navigation.
- Page title or contextual information where appropriate.
- Search entry point, if supported by the design.
- Notification entry point, prepared for later integration.
- User avatar.
- User menu.
- Theme selection, if implemented.
- Responsive behavior.

Do not create fake notification counts or user information.

Use placeholders only where actual authentication integration has not yet been completed.

## 6.3 Main Content Area

Create a reusable page container.

It must support:

- Consistent page spacing.
- Page headings.
- Optional descriptions.
- Breadcrumbs.
- Action areas.
- Responsive content widths.
- Scroll behavior.

Avoid duplicated layout code in individual routes.

---

# 7. Role-Based Navigation Foundation

Asset-ERP has seven existing application roles:

1. SYSTEM_ADMIN
2. STORE_OFFICER
3. ASSET_OFFICER
4. DEPARTMENT_CUSTODIAN
5. WORKSHOP_TECHNICIAN
6. AUTHORIZED_MANAGER
7. AUDITOR

Prepare centralized navigation configuration.

Recommended location:

`shared/constants/navigation.ts`

The configuration should define:

- Navigation label.
- Route.
- Icon.
- Required role or roles.
- Optional navigation group.
- Optional visibility condition.

Use the role-permission information discovered in P0.

Do not invent permissions.

Do not treat hiding a navigation item as authorization. The backend remains responsible for enforcing access control.

Prepare navigation so that P2 can connect it to the authenticated Keycloak user.

During P1, use controlled development configuration or preview fixtures for testing role-specific navigation. Do not implement fake authentication.

---

# 8. Route Layout Preparation

Use the existing Next.js App Router structure.

Implement the appropriate layouts for:

```text
app/
├── (auth)/
│   └── login/
│       └── page.tsx
│
├── (dashboard)/
│   ├── layout.tsx
│   ├── admin/
│   ├── store/
│   ├── assets/
│   ├── custodian/
│   ├── maintenance/
│   ├── manager/
│   └── auditor/
│
├── layout.tsx
├── page.tsx
└── globals.css
```

Requirements:

- Root layout must provide global application configuration.
- Authentication routes must have a separate layout where appropriate.
- Dashboard routes must use the reusable application shell.
- Route layouts must not duplicate sidebar and header implementation.
- Page components must remain lightweight.
- All role routes must load their shared layout.

Only create basic route placeholders.

Do not implement the complete dashboards or business functionality in P1.

---

# 9. Responsive Design

The entire foundation must be responsive.

Support:

- Desktop.
- Laptop.
- Tablet.
- Mobile.

## Desktop

- Persistent sidebar.
- Full application header.
- Spacious content area.
- Appropriate table and card layouts.

## Tablet

- Collapsible sidebar.
- Adapted navigation.
- Flexible content grid.
- Appropriate spacing.

## Mobile

- Drawer-based navigation.
- Compact header.
- Stacked content.
- Responsive cards.
- Horizontally manageable tables.
- Touch-friendly controls.
- No unnecessary horizontal page overflow.

Test at representative viewport sizes, including:

- 1440px desktop.
- 1024px laptop/tablet landscape.
- 768px tablet.
- 390px mobile.

Do not simply shrink the desktop layout. Adapt the layout to each screen size.

---

# 10. Shared Components and Reusable UI Patterns

Create a small, useful collection of reusable application components.

Recommended examples:

```text
shared/
└── components/
    ├── ui/
    ├── navigation/
    ├── forms/
    ├── feedback/
    └── data-display/
```

Prepare reusable patterns for:

- Page title and description.
- Action toolbar.
- Search field.
- Filter area.
- Status badge.
- Confirmation dialog.
- Loading skeleton.
- Empty state.
- Error state.
- Reusable data table wrapper.
- Responsive card grid.

Establish consistent component APIs and TypeScript types.

Do not build business-specific components prematurely.

---

# 11. Dashboard Widget Foundation

Prepare the widget architecture under:

`widgets/`

Preserve the existing widget categories:

```text
widgets/
├── dashboard-stats/
├── asset-summary/
├── maintenance-summary/
├── recent-activities/
├── pending-approvals/
└── charts/
```

Establish the reusable component patterns for:

- Summary cards.
- Metric displays.
- Chart containers.
- Activity lists.
- Approval summaries.

Use mock fixtures only when necessary to demonstrate the visual behavior of a component in isolation.

Clearly label mock data as development-only.

Do not make mock data appear to be real backend information.

Do not implement role-specific dashboard analytics in this phase.

---

# 12. Theme Support

Establish a consistent theme strategy.

If light and dark themes are supported:

- Configure centralized theme variables.
- Ensure all components respect the active theme.
- Avoid hardcoded background and text colors.
- Ensure charts and status badges remain readable.
- Verify theme consistency across navigation, cards, dialogs, and tables.

If theme switching is implemented, keep it centralized through the application's theme provider.

Do not introduce separate theme logic inside individual pages.

---

# 13. Accessibility and Usability

Follow practical accessibility standards.

Verify:

- Semantic HTML.
- Proper heading hierarchy.
- Accessible form labels.
- Keyboard navigation.
- Visible focus indicators.
- Accessible dialogs.
- Screen-reader-friendly buttons.
- Sufficient color contrast.
- Appropriate icon labels.
- Touch-friendly interactive controls.

Do not use color as the only indicator of status.

Ensure the interface remains usable without a mouse.

---

# 14. Component and Code Quality Standards

Follow these standards:

1. Use TypeScript for all application code.
2. Avoid `any` unless there is a documented reason.
3. Prefer reusable components over duplicated markup.
4. Keep components focused and maintainable.
5. Separate presentation from business logic.
6. Use centralized design tokens.
7. Follow consistent import conventions.
8. Avoid oversized page components.
9. Avoid unnecessary global state.
10. Avoid unnecessary client components.
11. Use Server Components by default where appropriate.
12. Use Client Components only when browser interaction or client state requires them.
13. Avoid unnecessary effects and duplicated state.
14. Preserve the folder architecture established in P0.

---

# 15. Testing and Verification

After implementation, execute the following checks.

## 15.1 Lint

```bash
npm run lint
```

Resolve lint errors.

## 15.2 TypeScript

```bash
npm run typecheck
```

Resolve TypeScript errors.

## 15.3 Unit Tests

```bash
npm test
```

Test:

- Shared UI components.
- Navigation configuration.
- Page layout components.
- Theme utilities.
- Reusable hooks.
- Component interaction behavior.

## 15.4 Production Build

```bash
npm run build
```

The complete application must compile successfully.

Do not disable build validation to force success.

## 15.5 Responsive Testing

Test the main application shell at:

- Desktop.
- Laptop.
- Tablet.
- Mobile.

Verify:

- Sidebar behavior.
- Header behavior.
- Navigation usability.
- Content layout.
- No unintended horizontal overflow.
- Dialog and dropdown usability.

## 15.6 Accessibility Testing

Check:

- Keyboard navigation.
- Focus indicators.
- Form labels.
- Heading structure.
- Color contrast.
- Dialog accessibility.

## 15.7 Browser Testing

Use the configured browser testing tools where available.

Verify:

- Root page loads.
- Login placeholder route loads.
- All seven dashboard routes load.
- Shared application shell renders.
- Sidebar navigation works.
- Responsive navigation works.
- Theme behavior works, if supported.
- No critical browser console errors occur.

---

# 16. Documentation Deliverables

Create or update the following:

```text
docs/
└── frontend/
    ├── design-system.md
    ├── ui-component-catalog.md
    ├── application-layout.md
    ├── navigation-architecture.md
    └── responsive-design.md
```

## design-system.md

Document:

- Color tokens and HEX values.
- Typography.
- Spacing.
- Border radius.
- Shadows.
- Theme behavior.
- Design conventions.

## ui-component-catalog.md

Document:

- Available shared components.
- Component responsibilities.
- Component usage conventions.
- Relevant props and variants.

## application-layout.md

Document:

- Root layout.
- Authentication layout.
- Dashboard layout.
- Sidebar.
- Header.
- Page container.

## navigation-architecture.md

Document:

- Central navigation configuration.
- Role-aware navigation.
- Route organization.
- Integration with P2 authentication.

## responsive-design.md

Document:

- Supported breakpoints.
- Desktop behavior.
- Tablet behavior.
- Mobile behavior.
- Responsive component conventions.

---

# 17. Strict Restrictions

During P1:

- Do not modify the backend.
- Do not change API contracts.
- Do not modify PostgreSQL.
- Do not modify Keycloak.
- Do not change existing authentication configuration.
- Do not implement the complete login workflow.
- Do not implement the complete role dashboards.
- Do not implement asset registration.
- Do not implement asset assignment.
- Do not implement asset transfer.
- Do not implement asset disposal.
- Do not implement maintenance workflows.
- Do not implement reporting functionality.
- Do not introduce fake backend integrations.
- Do not replace the approved folder structure.
- Do not create duplicate shared components.
- Do not introduce unnecessary dependencies.
- Do not refactor unrelated P0 functionality.

If an existing implementation must be adjusted to support P1, make the smallest necessary change and document it.

---

# 18. Definition of Done

P1 is complete only when:

### Design system

- [x] Centralized color tokens established.
- [x] Typography hierarchy established.
- [x] Spacing and layout tokens established.
- [x] Border and shadow conventions established.
- [x] Theme behavior verified.
- [x] Tailwind CSS integration verified.
- [x] shadcn/ui integration verified.

### Application shell

- [x] Reusable application shell implemented.
- [x] Sidebar implemented.
- [x] Header implemented.
- [x] Breadcrumb component implemented.
- [x] Page container implemented.
- [x] Navigation configuration established.
- [x] Role-aware navigation foundation prepared.
- [x] Authentication and dashboard layouts separated.

### Components

- [x] Required reusable UI components prepared.
- [x] Feedback components prepared.
- [x] Data presentation patterns prepared.
- [x] Widget foundation prepared.
- [x] Components use consistent design tokens.

### Responsive behavior

- [x] Desktop verified.
- [x] Laptop verified.
- [x] Tablet verified.
- [x] Mobile verified.
- [x] No critical layout overflow.
- [x] Navigation works across screen sizes.

### Quality

- [x] Accessibility checks completed.
- [x] ESLint passes.
- [x] TypeScript passes.
- [x] Unit tests pass.
- [x] Production build passes.
- [x] Browser tests pass where configured.
- [x] No critical browser console errors.

### Documentation

- [x] Design system documented.
- [x] Component catalog documented.
- [x] Layout architecture documented.
- [x] Navigation architecture documented.
- [x] Responsive design documented.

---

# 19. Final P1 Implementation Report

Create:

`docs/frontend/p1-foundation-report.md`

Include:

## A. Implementation Summary

Explain the design system and frontend foundation created.

## B. Design System

Document the actual colors, typography, spacing, component styles, and theme behavior.

## C. Application Shell

Document sidebar, header, page container, and navigation behavior.

## D. Component Inventory

List all reusable components implemented.

## E. Responsive Verification

| Viewport | Sidebar | Header | Content | Result |
|---|---|---|---|---|
| Desktop | | | | |
| Laptop | | | | |
| Tablet | | | | |
| Mobile | | | | |

## F. Testing Results

| Test | Passed | Failed | Skipped | Result |
|---|---:|---:|---:|---|
| ESLint | | | | |
| TypeScript | | | | |
| Unit Tests | | | | |
| Production Build | | | | |
| Browser Tests | | | | |
| Responsive Tests | | | | |
| Accessibility Checks | | | | |

Report actual test counts from the testing tools. Do not invent results.

## G. Remaining Issues

Document:

- Outstanding defects.
- Missing components.
- Accessibility issues.
- Responsive issues.
- Technical limitations.

## H. Final Status

Choose:

- **COMPLETED:** All required P1 checks passed.
- **COMPLETED WITH WARNINGS:** Foundation is usable, but noncritical issues remain.
- **INCOMPLETE:** Required components or verification steps remain.
- **BLOCKED:** Environment or dependency problems prevented completion.

## I. Next Phase

Confirm readiness for:

**P2 — Authentication and Authorization Integration.**

---

# 20. Final Execution Instructions

Execute P1 systematically:

1. Inspect the existing P0 frontend implementation.
2. Review the approved architecture and documentation.
3. Establish centralized design tokens.
4. Configure Tailwind CSS and shadcn/ui.
5. Implement reusable shared components.
6. Implement the main application shell.
7. Implement sidebar and header.
8. Establish role-aware navigation configuration.
9. Implement reusable page layouts.
10. Prepare dashboard widget foundations.
11. Implement responsive behavior.
12. Verify accessibility.
13. Run tests and production build.
14. Update documentation.
15. Produce the P1 implementation report.

Do not merely describe the proposed design system. Actually implement it in the existing frontend project.

Preserve the architecture established in P0.

**The final result must be a professional, consistent, reusable, responsive enterprise frontend foundation that is ready for P2 — Authentication and Authorization Integration.**