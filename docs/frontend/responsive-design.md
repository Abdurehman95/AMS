# Asset-ERP Responsive Design Guide

## 1. Breakpoints
Uses standard Tailwind CSS v4 responsive breakpoints:
- **Mobile (`< 768px`, tested at `390x844`):** Drawer-based `Sheet` sidebar triggered from the compact header, stacked `PageHeader` actions, 1-column `ResponsiveCardGrid`, and horizontally scrollable `DataTable` containers (`overflow-x-auto`) without page overflow.
- **Tablet (`768px–1023px`, tested at `768x1024`):** Persistent collapsible sidebar (`md:flex`), 2-column card grids (`md:grid-cols-2`), adapted spacing (`sm:px-6`).
- **Laptop (`1024px–1279px`, tested at `1024x768`):** Full header controls including disabled search entry point (`lg:inline-flex`), flexible 2–3 column grids.
- **Desktop (`>= 1280px`, tested at `1440x900`):** Full `16rem` expanded sidebar (collapsible to `4.25rem` icon rail), `80rem` (`1280px`) max-width centered content container (`lg:px-8`), 3–4 column stat and card grids.

## 2. Overflow & Touch Safety
- `AppShell` enforces `overflow-x-hidden` on the outer container and `min-w-0` on flex children (`main` and header wrapper).
- Buttons, navigation links, and mobile drawer triggers maintain comfortable padding (`>= 32px`–`40px` hit targets) and clear focus rings (`focus-visible:ring-2`).

