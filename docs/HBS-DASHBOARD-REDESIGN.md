# HBS CRM dashboard layout

The admin workspace follows the supplied App1 reference: charcoal navigation and surfaces, a slim header, four summary cards, a weekly task chart, client progress and recent activity. HBS forest-green and peach accents identify actions and focus states. Harley remains the owner identity.

## Structure

- `components/ui/app-1.tsx` composes the overview using existing overview and CRM API responses.
- `components/ui/task-throughput.tsx` loads Recharts separately and provides a matching data table outside the chart.
- `components/ui/{card,button,badge,progress}.tsx` are shared, typed primitives. Radix implements progress semantics and button slots.
- `app/admin/admin-ui.tsx` retains the navigation callbacks, sidebar preference, mobile focus trap and drawer dismissal. Its client shortcuts use actual client records.
- `app/admin/dashboard.css` scopes the dark palette to the admin shell. Existing styles use colour variables with their original light fallbacks, keeping client portals and login screens on their existing palettes.
- Tailwind v4 is configured with the `tw:` prefix, without preflight. The `@/` alias and `components.json` support the supplied component structure without resetting existing pages.

## Data and permissions

No database migration, authentication change or API mutation change is required. Task charts count creation timestamps and the current completion timestamps retained on existing tasks, grouped into UK calendar weeks. They do not claim to reconstruct deleted tasks or historical completion events after reopening. Client progress measures completed client tasks, rather than website build progress.

Unavailable API data displays an explicit error and dashes. Empty data has separate empty states. Overview creation actions follow the existing `canEdit` response; server permissions remain authoritative. The website builder's unsaved-change navigation guard is retained.

## Validation

- TypeScript and production build passed.
- All 86 automated tests passed, including UK daylight-saving week boundaries, invalid/future timestamps, reopened tasks and isolated client progress.
- Browser checks used fictional records served by a local-only HTTP review proxy outside this repository. No sample records or review route are included in the application.
- Verified desktop sidebar collapse, pinned profile, four/eight-week chart controls and data table, task confirmation controls, client directory and analytics, pipeline access, calendar and builder/error surfaces.
- Verified phone and tablet layouts without document overflow; mobile drawer Escape dismissal returns focus to its trigger.
- Authenticated production data flows and private-provider integrations require the relevant environment variables and signed-in session. Local visual checks do not establish provider connectivity.

The redesign is prepared on a preview branch. Production promotion is a separate release step.
