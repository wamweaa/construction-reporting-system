# Construction Reporting - frontend

React 18 + Vite 5 + React Router 6 + TanStack Query 5 + Axios + Tailwind 3, talking to the Flask API in `../backend`.

```bash
cd frontend
npm install
cp .env.example .env     # leave VITE_API_BASE_URL empty in dev (Vite proxies /api to :5000)
npm run dev              # http://localhost:5173  (start the backend first: python app.py)
npm test                 # node:test, no install needed for the logic tests
npm run build            # production build -> dist/  (Vercel: set VITE_API_BASE_URL to the backend URL)
```

## What is built

| Area | Where |
|---|---|
| Design system: palette/type scale (Part 13) as Tailwind tokens; Button, Card, Badge, Modal (focus trap, Esc), Field set, DataList (table on desktop, cards on phones), Skeletons, Empty/Error states, ErrorBoundary, SVG line chart | `tailwind.config.js`, `src/components/ui/` |
| App shell: collapsible role-aware sidebar (main / project / project setup / administration / settings), mobile drawer, global search, notifications bell, user menu, skip link, offline banner | `src/components/layout/` |
| Auth: login, silent token refresh (single-flight), expiry handling, protected routes with permission guards | `src/auth/`, `src/api/client.js` |
| Dashboards (site team / manager / admin / stakeholder), projects list, **guided 5-step project wizard**, project overview | `DashboardPage`, `ProjectsPage`, `ProjectWizardPage`, `ProjectOverviewPage` |
| **Weekly Workspace** and **Daily Editor** (progressive disclosure, autosave state machine, atomic save, copy previous day, photos) | `WeeklyWorkspacePage`, `DailyEditorPage` |
| Report detail and manager review, approve / return / reopen, frozen PDF versions | `ReportDetailPage` |
| **Progress** (planned vs actual, trend chart, programme items, source reports, recalculate) | `ProgressPage` |
| **Safety, Quality (inspections + defects), Issues, Stakeholders** - one declarative register screen with filters, summary cards, forms, delete | `components/registers/RegisterPage.jsx`, `lib/registers.js` |
| **Documents** (upload with progress, download, edit, delete), **History** (filters, readable actions, what-changed diffs) | `DocumentsPage`, `HistoryPage` |
| **Progress reports (PPR)**: list, create, generate, written sections, submit / return / approve, frozen PDF | `PprListPage`, `PprDetailPage` |
| **Admin**: users and roles, section templates (field builder, live preview, versions, publish/archive), project section setup with live editor preview and PDF layout, section permissions grid, members, reporting setup (working days, week start, timezone, approval policy), PDF branding (colour, logo) | `UsersPage`, `Template*Page`, `SectionConfigPage`, `PermissionsPage`, `MembersPage`, `ReportingConfigPage`, `BrandingPage` |
| **Settings**: profile, change password, notification preferences, system status (user managers) | `SettingsPage` |
| **Offline resilience**: edits kept on the device and offered back after a crash/offline spell (with a warning if the server moved on), reconnect retry, offline banner, photos picked offline upload on reconnect, submit/approve refuse while offline | `lib/draftStore.js`, `DailyEditorPage`, `PhotoUploader` |

The business logic lives in dependency-free modules in `src/lib/` so it can be unit tested without a browser.

## Verification - read this

Run in the authoring sandbox (no network, so React 18 / Router / Query / Axios / Vite / Tailwind were never installed):

- `npm test`: **86 tests pass**. 58 are logic tests of `src/lib/` (real behaviour). 28 are server-render smoke tests: every screen is
  bundled with esbuild (router/query/axios/toast replaced by small shims in `test/shims/`) and rendered with API payloads shaped like the
  backend's, and the markup is asserted (states, labels, permissions, locked/approved/empty/error views, initial state loaded from data,
  no `undefined`/`NaN`).
- **Not verified:** `npm install` / `npm run build`, the Tailwind CSS build, behaviour against the real router/query/axios packages (React 19
  was used for the smoke renders), any click/typing/timer behaviour in a real browser, real network calls, form submissions, and layout on a
  phone. Expect some fixes on first run.

## Known gaps

- Offline is "do not lose work", not offline-first: no service worker / installable app, a report that was never opened cannot be opened
  offline, and photos picked offline are kept in memory only (lost if the tab is closed before reconnecting). Workflow actions (submit,
  approve) are deliberately never queued: a report is never shown as submitted unless the server confirmed it.
- Not built: editing a project's name/client/status after creation, report naming settings, a full notifications page (only the bell
  list), async PPR PDF export in the UI (the API supports it), document version history (not supported by the API).
- No end-to-end browser tests.
# constuction-reporting-system
