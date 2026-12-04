// Server-render smoke tests: every screen is bundled with esbuild (router/query/axios/toast replaced by tiny
// shims) and rendered with the API payload shapes the backend really returns. This catches import/syntax
// errors, crashes on real data, missing states and accessibility regressions. It does NOT exercise clicks,
// effects or real network calls.
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { COVERAGE, makeSections } from "./fixtures.js";
import { addDays, todayISO } from "../src/lib/format.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const OPT = "/opt/npm-tools/node_modules";
let lib = null, skipReason = null;

async function loadEsbuild() {
  try { return await import("esbuild"); } catch { /* fall through */ }
  if (existsSync(OPT)) return createRequire(OPT + "/")("esbuild");
  return null;
}

before(async () => {
  const esbuild = await loadEsbuild();
  if (!esbuild) { skipReason = "esbuild is not installed"; return; }
  const out = path.join(tmpdir(), `crs-smoke-${process.pid}.cjs`);
  const s = (f) => path.join(here, "shims", f);
  await esbuild.build({
    entryPoints: [path.join(here, "smoke-entry.jsx")], bundle: true, platform: "node", format: "cjs", outfile: out,
    jsx: "automatic", logLevel: "silent", define: { "import.meta.env": "{}" },
    nodePaths: existsSync(OPT) ? [OPT] : [],
    alias: { "react-router-dom": s("react-router-dom.jsx"), "@tanstack/react-query": s("react-query.jsx"), axios: s("axios.js"), "react-hot-toast": s("hot-toast.jsx") },
  });
  lib = createRequire(import.meta.url)(out);
});

// ---------------------------------------------------------------- fixtures (shapes copied from the Flask API)
const PERMS = {
  site: ["project.view", "dashboard.view", "report.view", "report.create", "report.edit", "report.submit", "attachment.upload", "progress.view"],
  manager: ["project.view", "dashboard.view", "report.view", "report.create", "report.edit", "report.submit", "report.review", "report.approve", "report.reopen", "pdf.generate", "progress.view", "project.create"],
};
const U = {
  site: { id: 2, name: "Sam Site", email: "site@x.io", roles: ["site_team"], permissions: PERMS.site },
  manager: { id: 3, name: "Mary Manager", email: "mgr@x.io", roles: ["manager"], permissions: PERMS.manager },
  admin: { id: 1, name: "Ada Admin", email: "admin@x.io", roles: ["admin"], permissions: [] },
};
const project = { id: 1, name: "Westlands Tower", reference: "TP-001", client: "ACME", location: "Nairobi", status: "active", approval_policy: "manager_approves", has_logo: false };
const report = (over = {}) => ({ id: 12, project_id: 1, report_type: "daily", report_date: "2026-11-25", week_start: "2026-11-23", week_end: "2026-11-29", parent_weekly_id: 5,
  status: "draft", day_state: "working", no_work_reason: null, title: null, report_number: "TP-001-D-20261125", executive_summary: null, weekly_stale: false,
  submitted_at: null, reviewed_at: null, approved_at: null, return_reason: null, return_section: null, return_field: null, updated_at: "2026-11-25T08:00:00", version: 3, ...over });
const weekly = (over = {}) => report({ id: 5, report_type: "weekly", report_date: "2026-11-23", parent_weekly_id: null, report_number: "TP-001-W-20261123", weekly_stale: true, version: 1, ...over });
const workflow = (actions = ["submit"], over = {}) => ({ report: report(), available_actions: actions, approval: { policy: "manager_approves", required: ["manager"], recorded: [], pending: ["manager"], ...over } });
const editorPayload = (over = {}, sectionOver = {}) => ({ report: report(), editable: true, lock_reason: null, sections: makeSections({
  activities: { existing_values: [{ id: 1, name: "Excavation", code: "A-100", unit: "m3", planned_qty: 100, completed_qty: 40, progress_pct: 40 }] },
  manpower: { existing_values: [{ id: 1, contractor: "KVM", trade: "Mason", headcount: 4, hours_worked: 8, man_hours: 32 }] }, ...sectionOver }), ...over });

function setup(data = {}, extra = {}) {
  Object.assign(globalThis, { __data: data, __params: extra.params || {}, __errors: extra.errors || {}, __loading: extra.loading || [], __matches: extra.matches || {} });
}
const html = (name, ctx) => lib.render(name, ctx);
const text = (h) => h.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/\s+/g, " ");
function clean(h) { const t = text(h); assert.ok(!/undefined|NaN|\[object Object\]/.test(t), `bad value in output: ${t.match(/.{0,40}(undefined|NaN|\[object Object\]).{0,20}/)?.[0]}`); return t; }
const need = (t, ...parts) => parts.forEach((p) => assert.ok(t.includes(p), `missing "${p}"`));
const hasLabel = (h, label) => h.includes(`aria-label="${label}"`);
const skip = (t) => { if (skipReason) { t.skip(skipReason); return true; } return false; };

// ---------------------------------------------------------------- tests
test("login: labelled fields, show-password toggle, remember option", (t) => {
  if (skip(t)) return;
  setup();
  const h = html("LoginPage");
  const x = clean(h);
  need(x, "Sign in", "Email", "Password", "Keep me signed in", "Ask an administrator");
  assert.match(h, /aria-label="Show password"/);
  assert.match(h, /autoComplete="current-password"|autocomplete="current-password"/i);
});

test("dashboard: site, manager, admin, no-project, loading and error states", (t) => {
  if (skip(t)) return;
  const row = { report_id: 12, report_number: "TP-001-D-20261125", project_name: "Westlands Tower", date: "2026-11-25", status: "draft" };
  const weeks = [{ project_id: 1, project_name: "Westlands Tower", week_start: "2026-11-23", weekly_report_id: 5, coverage: { expected_count: 5, working_count: 2, no_work_count: 1, missing_count: 2 } }];
  setup({ dashboard: { role: "site_team", user: { name: "Sam" }, project_count: 1, unread_notifications: 0, cards: { drafts: 1, returned_for_corrections: 2, submitted: 0, reports_to_complete: 3 }, sections: { needs_attention: [row], current_weeks: weeks } }, notifications: { data: [], unread: 0 } });
  let h = html("DashboardPage", { user: U.site });
  let x = clean(h);
  need(x, "What needs reporting", "Returned for corrections", "TP-001-D-20261125", "Open week", "3 of 5");
  assert.match(h, /href="\/reports\/12\/edit"/);

  setup({ dashboard: { role: "manager", cards: { pending_approvals: 1, critical_issues: 2 }, sections: { pending_queue: [{ ...row, status: "submitted" }], delayed_activities: [{ project_id: 1, id: 4, code: "A", name: "Piling", variance_pct: -12 }], current_weeks: [] } } });
  h = html("DashboardPage", { user: U.manager });
  x = clean(h);
  need(x, "What needs your attention", "Waiting for review", "Piling", "-12% vs plan", "needs attention");
  assert.match(h, /href="\/reports\/12\/review"/);

  setup({ dashboard: { role: "admin", cards: { total_projects: 3, active_users: 9 }, sections: { pending_queue: [], current_weeks: [] } } });
  need(clean(html("DashboardPage", { user: U.admin })), "Organisation overview", "Total projects", "Nothing waiting");

  setup({ dashboard: { role: "none", sections: {}, cards: {} } });
  need(clean(html("DashboardPage", { user: U.site })), "You are not part of a project yet");

  setup({}, { loading: ["dashboard"] });
  assert.match(html("DashboardPage", { user: U.site }), /role="status"/);
  setup({}, { errors: { dashboard: new lib.ApiError({ network: true, message: "Cannot reach the server. Check your connection and try again." }) } });
  const e = html("DashboardPage", { user: U.site });
  need(clean(e), "We could not load this", "Cannot reach the server", "Try again");
  assert.match(e, /role="alert"/);
});

test("projects: list, search box, empty state, create only with permission", (t) => {
  if (skip(t)) return;
  setup({ projects: [project, { ...project, id: 2, name: "Harbour Works", reference: "HW-2", status: "planning" }] });
  let h = html("ProjectsPage", { user: U.manager });
  need(clean(h), "Westlands Tower", "Harbour Works", "Create project", "Planning");
  assert.match(h, /href="\/projects\/2"/);
  assert.ok(!text(html("ProjectsPage", { user: U.site })).includes("Create project"));
  setup({ projects: [] });
  need(clean(html("ProjectsPage", { user: U.site })), "No projects yet", "You have not been added to a project yet");
});

test("project overview: progress, current week button vs start week", (t) => {
  if (skip(t)) return;
  const today = todayISO();
  const base = { project, progress: { actual_pct: 42.5, planned_pct: 50, variance_pct: -7.5, schedule_status: "behind_schedule", items: [] } };
  setup({ ...base, weeks: [{ id: 5, week_start: addDays(today, -2), week_end: addDays(today, 4), status: "draft", report_number: "TP-001-W-1", weekly_stale: true }] }, { params: { pid: "1" } });
  let x = clean(html("ProjectOverviewPage", { user: U.manager }));
  need(x, "Westlands Tower", "Open this week", "42.5%", "Behind schedule", "Totals out of date");
  setup({ ...base, weeks: [] }, { params: { pid: "1" } });
  x = clean(html("ProjectOverviewPage", { user: U.manager }));
  need(x, "Start this week", "No reporting weeks yet");
  const viewOnly = { ...U.site, permissions: ["project.view", "progress.view"] };
  assert.ok(!text(html("ProjectOverviewPage", { user: viewOnly })).includes("Start this week"));   // no report.create -> no start button
  assert.ok(text(html("ProjectOverviewPage", { user: U.site })).includes("Start this week"));
});

test("weekly workspace: five day cards in distinct states, totals, checks, workflow and PDF", (t) => {
  if (skip(t)) return;
  const cov = { ...COVERAGE, days: COVERAGE.days.map((d) => ({ ...d, updated_at: d.report_id ? "2026-11-25T08:00:00" : null, has_activities: d.report_id === 12, has_manpower: false })) };
  setup({
    project, weekly: weekly(), coverage: cov, workflow: workflow(["submit"]), weeks: [],
    "weekly-summary": { stale: true, summary: { worker_days: 12, man_hours: 96, activities: [{ code: "A-100", name: "Excavation", unit: "m3", completed_qty: 45 }], materials: [] } },
    "weekly-editor": { editable: true, executive_summary: "", can_edit_summary: true, sections: [], next_week_plan: [{ id: 1, name: "Formwork", code: "F-1", planned_start: "2026-11-30", planned_end: "2026-12-02" }], plan_adherence: { available: true, adherence_pct: 50, items: [{ delivered: true }, { delivered: false }] } },
    "pdf-versions": [],
  }, { params: { pid: "1", wid: "5" } });
  const h = html("WeeklyWorkspacePage", { user: U.manager });
  const x = clean(h);
  need(x, "Week of Mon 23 Nov - Sun 29 Nov", "Daily reports", "Create report", "Approved - locked", "Weather", "No work", "Not submitted",
       "Worker-days", "12", "Refresh totals", "Week checks", "Weekly workflow", "PDF", "Presentation PDF", "Formwork", "50% delivered", "Activities this week");
  assert.equal((h.match(/aria-label="(Mon|Tue|Wed|Thu|Fri) \d+ Nov: /g) || []).length, 5);
  assert.match(h, /href="\/reports\/12\/edit"/);         // draft day opens the editor
  assert.match(h, /href="\/reports\/11"/);               // approved day opens read-only
  assert.match(h, /Previous week/);
  // site team may refresh totals (report.edit) but has no pdf.generate, so no presentation button
  const siteX = text(html("WeeklyWorkspacePage", { user: U.site }));
  assert.ok(siteX.includes("Refresh totals") && !siteX.includes("Presentation PDF"));
  const stakeX = text(html("WeeklyWorkspacePage", { user: { ...U.site, permissions: ["project.view", "report.view"] } }));
  assert.ok(!stakeX.includes("Refresh totals") && !stakeX.includes("Create report"));   // view-only users get no create/refresh controls
});

test("weekly workspace: loading and error", (t) => {
  if (skip(t)) return;
  setup({}, { params: { pid: "1", wid: "5" }, loading: ["weekly"] });
  assert.match(html("WeeklyWorkspacePage", { user: U.manager }), /role="status"/);
  setup({}, { params: { pid: "1", wid: "5" }, errors: { weekly: new lib.ApiError({ status: 404, message: "That item could not be found." }) } });
  need(clean(html("WeeklyWorkspacePage", { user: U.manager })), "We could not open this week", "could not be found");
});

test("daily editor: essential sections first, optional ones offered, existing data shown", (t) => {
  if (skip(t)) return;
  setup({ editor: editorPayload(), workflow: workflow(["submit"]), "progress-items": [{ id: 7, code: "A-100", name: "Excavation" }], attachments: [], "pdf-versions": [] }, { params: { rid: "12" } });
  const h = html("DailyEditorPage", { user: U.site });
  const x = clean(h);
  need(x, "Site & report information", "Activities", "Manpower", "Weather", "Delays & issues", "Add section", "Copy previous day", "Completion", "Photographs",
       "Programme item", "Man-hours: 32", "Progress %: 40", "Back to the week", "Save automatically", "Required", "Optional");
  for (const hidden of ["Materials", "Visitors", "Equipment", "HSE (client)"]) assert.ok(!x.includes(hidden + " Optional"), `${hidden} should not be open yet`);
  assert.match(h, /value="Excavation"/);
  assert.match(h, /value="Mason"/);
  assert.match(h, /aria-expanded="true"/);
});

test("daily editor: sections with data appear without being added; hidden-with-data is announced", (t) => {
  if (skip(t)) return;
  setup({ editor: editorPayload({}, { materials: { existing_values: [{ id: 1, material: "Cement", opening: 10, received: 5, used: 2, remaining: 13 }] } }), workflow: workflow([]), attachments: [] }, { params: { rid: "12" } });
  const x = clean(html("DailyEditorPage", { user: U.site }));
  need(x, "Materials", "Closing balance: 13", "No workflow actions are available");
});

test("daily editor: approved report is locked, explained and read-only", (t) => {
  if (skip(t)) return;
  const locked = editorPayload({ editable: false, lock_reason: "This report is approved and locked for editing", report: report({ status: "approved", approved_at: "2026-11-26T09:00:00" }) });
  setup({ editor: locked, workflow: workflow(["reopen"]), attachments: [], "pdf-versions": [{ version: 1, is_current: true, created_at: "x" }] }, { params: { rid: "12" } });
  const h = html("DailyEditorPage", { user: U.manager });
  const x = clean(h);
  need(x, "locked for editing", "A reviewer can reopen it", "Reopen", "Approved", "Photos are locked with the report", "frozen approved version");
  for (const gone of ["Add section", "Copy previous day", "Save automatically", "Add row", "Remove Activities row"]) assert.ok(!x.includes(gone), `${gone} must not show on a locked report`);
  assert.match(h, /disabled/);
});

test("daily editor: returned report shows the reason and a link to the section", (t) => {
  if (skip(t)) return;
  setup({ editor: editorPayload({ report: report({ status: "corrections_required", return_reason: "Headcount looks wrong", return_section: "manpower" }) }), workflow: workflow(["submit"]), attachments: [] }, { params: { rid: "12" } });
  need(clean(html("DailyEditorPage", { user: U.site })), "Corrections requested", "Headcount looks wrong", "Go to manpower");
});

test("daily editor: a no-work day shows its reason picker", (t) => {
  if (skip(t)) return;
  const e = editorPayload({ report: report({ day_state: "no_work", no_work_reason: "weather" }) }, { summary: { existing_values: { report_title: null, executive_summary: null, day_state: "no_work", no_work_reason: "weather" } } });
  setup({ editor: e, workflow: workflow([]), attachments: [] }, { params: { rid: "12" } });
  const h = html("DailyEditorPage", { user: U.site });
  need(clean(h), "Reason", "A holiday, closure or weather stop", "100%");
  assert.match(h, /<option value="weather" selected/);
});

test("report detail + review mode, weekly redirect", (t) => {
  if (skip(t)) return;
  setup({ editor: editorPayload({ report: report({ status: "submitted", submitted_at: "2026-11-25T10:00:00" }), editable: false, lock_reason: "x" }), workflow: workflow(["review", "return"]), attachments: [], "pdf-versions": [] }, { params: { rid: "12" }, matches: { "/reports/:rid/review": { params: { rid: "12" } } } });
  let x = clean(html("ReportDetailPage", { user: U.manager }));
  need(x, "Review: Wed 25 Nov 2026", "Review checklist", "Excavation", "Mason", "Mark as reviewed", "Request corrections", "Submitted");
  setup({ editor: editorPayload({ report: report({ status: "approved", approved_at: "2026-11-26T09:00:00" }), editable: false }), workflow: workflow([]), attachments: [], "pdf-versions": [] }, { params: { rid: "12" } });
  x = clean(html("ReportDetailPage", { user: U.site }));
  need(x, "approved and locked", "Wed 25 Nov 2026");
  assert.ok(!x.includes("Review checklist"));
  setup({ editor: editorPayload({ report: weekly() }), workflow: workflow([]) }, { params: { rid: "5" } });
  assert.match(html("ReportDetailPage", { user: U.manager }), /data-navigate="\/projects\/1\/weeks\/5"/);
});

test("app shell: skip link, role-aware navigation, project context", (t) => {
  if (skip(t)) return;
  setup({ notifications: { data: [{ id: 1, message: "TP-001-D-20261125 needs corrections", read: false, created_at: "2026-11-25T08:00:00", report_id: 12 }], unread: 1 }, project }, { matches: { "/projects/:pid": { params: { pid: "1" } } } });
  const h = html("AppShell", { user: U.site });
  const x = clean(h);
  need(x, "Skip to content", "Dashboard", "Projects", "Overview & weeks", "Westlands Tower", "Construction Reporting");
  assert.match(h, /aria-label="Notifications, 1 unread"/);
  assert.match(h, /aria-label="Open navigation"/);
  assert.match(h, /id="main"/);
});

test("day cards, modal and error state", (t) => {
  if (skip(t)) return;
  const card = (o) => ({ date: "2026-11-23", label: "Mon 23 Nov", reportId: null, status: null, dayState: "not_submitted", state: "missing", completion: 0, hasActivities: false, hasManpower: false, canCreate: true, isFuture: false, isToday: false, updatedAt: null, ...o });
  let x = clean(lib.renderCard(card()));
  need(x, "Not submitted", "No report has been created for this day.", "Create report");
  need(clean(lib.renderCard(card({ isFuture: true, canCreate: false }))), "This day has not happened yet.");
  need(clean(lib.renderCard(card({ reportId: 3, status: "submitted", dayState: "no_work", noWorkReason: "public_holiday", state: "no_work", completion: 100 }))), "No work - Public holiday", "Submitted", "View report");
  need(clean(lib.renderCard(card({ reportId: 4, status: "corrections_required", state: "corrections_required", completion: 67, hasActivities: true, isToday: true }))), "Fix corrections", "Today", "67%", "Manpower - not yet");
  const m = lib.renderModal();
  assert.match(m, /role="dialog"/); assert.match(m, /aria-modal="true"/); assert.match(m, /aria-labelledby=/);
  need(clean(lib.renderError({ response: { status: 403, data: { message: "Missing permission: report.review" } } })), "Missing permission: report.review");
  assert.ok(!text(lib.renderError({ response: { status: 403, data: {} } }, true)).includes("Try again"));   // 403 cannot be fixed by retrying
  assert.ok(text(lib.renderError(new Error("offline"), true)).includes("Try again"));
});

// ================================================================ the rest of the screens
const MGR = { ...U.manager, permissions: [...PERMS.manager, "progress.edit", "audit.view", "project.edit", "section.admin", "document.manage"] };
const params = { pid: "1" };

test("progress: totals, trend, delayed activities, per-item actions only with permission", (t) => {
  if (skip(t)) return;
  const item = (o) => ({ id: 1, code: "A-100", name: "Excavation", location: "Block A", unit: "m3", planned_qty: 100, completed_qty: 40, progress_pct: 40, planned_pct: 48.28, variance_pct: -8.28, status: "behind", baseline_start: "2026-11-01", baseline_finish: "2026-11-30", ...o });
  setup({ progress: { actual_pct: 40, planned_pct: 48.28, variance_pct: -8.28, schedule_status: "behind_schedule", items: [item(), item({ id: 2, code: "B", name: "Slab", status: "complete", progress_pct: 100, variance_pct: 51, planned_pct: 49 })] },
          "progress-history": [{ date: "2026-11-11", actual_pct: 10, planned_pct: 20 }, { date: "2026-11-18", actual_pct: 25, planned_pct: 35 }, { date: "2026-11-25", actual_pct: 40, planned_pct: 48 }] }, { params });
  let h = html("ProgressPage", { user: MGR });
  let x = clean(h);
  need(x, "Progress", "Behind schedule", "-8.28%", "Trend", "1 delayed activity: Excavation", "Excavation", "Complete", "Recalculate", "New item", "Sources");
  assert.match(h, /<svg[^>]*role="img"/);
  const view = text(html("ProgressPage", { user: U.site }));
  assert.ok(!view.includes("Recalculate") && !view.includes("New item") && view.includes("Sources"));
  setup({ progress: { actual_pct: null, planned_pct: null, variance_pct: null, schedule_status: "on_schedule", items: [] }, "progress-history": [{ date: "a", actual_pct: null, planned_pct: null }] }, { params });
  need(clean(html("ProgressPage", { user: MGR })), "No programme items yet", "Not enough approved reports");
});

test("registers: issues, safety, quality (tabs), stakeholders, empty state", (t) => {
  if (skip(t)) return;
  const summary = { total: 4, by_status: { open: 2, in_progress: 1, resolved: 1 }, open_critical: 1, overdue: 2 };
  setup({ register: { data: [{ id: 1, title: "Crane breakdown", priority: "high", status: "open", responsible: "KVM", due_date: "2026-11-30" }], total: 1 }, "register-summary": summary }, { params });
  let h = html("IssuesPage", { user: MGR });
  let x = clean(h);
  need(x, "Issues", "Crane breakdown", "High", "Open", "KVM", "Critical and open", "Overdue", "New issue", "Overdue only");
  assert.ok(hasLabel(h, "Edit Crane breakdown") && hasLabel(h, "Delete Crane breakdown"));
  const siteH = html("IssuesPage", { user: U.site });
  assert.ok(text(siteH).includes("New issue") && hasLabel(siteH, "Edit Crane breakdown") && !hasLabel(siteH, "Delete Crane breakdown"));   // delete needs project.edit
  assert.ok(!text(html("IssuesPage", { user: { ...U.site, permissions: ["project.view"] } })).includes("New issue"));
  need(clean(html("SafetyPage", { user: MGR })), "Safety incidents", "Severity");
  need(clean(html("QualityPage", { user: MGR })), "Quality", "Inspections", "Defects");
  assert.match(html("QualityPage", { user: MGR }), /role="tablist"/);
  setup({ register: { data: [{ id: 1, name: "Jane Client", organisation: "ACME", role: "Client rep", email: "j@acme.io" }], total: 1 } }, { params });
  h = html("StakeholdersPage", { user: MGR });
  x = clean(h);
  need(x, "Stakeholders", "Jane Client", "ACME");
  assert.ok(!x.includes("Critical and open"));
  setup({ register: { data: [], total: 0 }, "register-summary": { total: 0, by_status: {} } }, { params });
  need(clean(html("IssuesPage", { user: MGR })), "No issues yet");
});

test("documents: list with download, manage controls only for document.manage", (t) => {
  if (skip(t)) return;
  setup({ documents: [{ id: 1, project_id: 1, title: "Contract", category: "legal", description: "Signed copy", filename: "contract.pdf", size: 2048, created_at: "2026-11-20T10:00:00" }] }, { params });
  const dh = html("DocumentsPage", { user: MGR });
  need(clean(dh), "Documents", "Contract", "Signed copy", "2.0 KB", "Upload document", "version history for documents is not supported");
  assert.ok(hasLabel(dh, "Download Contract") && hasLabel(dh, "Edit Contract") && hasLabel(dh, "Delete Contract"));
  const vh = html("DocumentsPage", { user: U.site });
  assert.ok(hasLabel(vh, "Download Contract") && !hasLabel(vh, "Delete Contract") && !text(vh).includes("Upload document"));
  setup({ documents: [] }, { params });
  need(clean(html("DocumentsPage", { user: MGR })), "No documents yet");
});

test("history: readable actions and expandable changes", (t) => {
  if (skip(t)) return;
  setup({ history: { total: 1, data: [{ id: 1, action: "workflow.approve", entity_type: "report", entity_id: 12, actor: "Mary Manager", reason: null, created_at: "2026-11-25T10:00:00", old: '{"status":"reviewed"}', new: '{"status":"approved"}' }] } }, { params });
  need(clean(html("HistoryPage", { user: MGR })), "History", "Workflow: approve", "Mary Manager", "What changed (1)", "cannot be edited or removed", "Workflow (submit, review, approve)");
  setup({ history: { total: 0, data: [] } }, { params });
  need(clean(html("HistoryPage", { user: MGR })), "No activity yet");
});

test("progress reports: list and detail in each state", (t) => {
  if (skip(t)) return;
  setup({ pprs: [{ id: 1, number: "TP-001-PPR-01", title: "November", cutoff_date: "2026-11-30", progress_pct: 42.5, status: "draft", updated_at: "2026-11-25T08:00:00" }] }, { params });
  need(clean(html("PprListPage", { user: U.site })), "Progress reports", "TP-001-PPR-01", "42.5%", "Draft", "New progress report");
  const content = { project_info: { name: "Westlands", reference: "TP-001", cutoff_date: "2026-11-30" }, executive_summary: "On track", recommendations: null, next_steps: null,
    progress_overview: { actual_pct: 42.5, planned_pct: 50, variance_pct: -7.5, schedule_status: "behind_schedule" },
    progress_by_activity: [{ code: "A", name: "Excavation", planned_qty: 100, completed_qty: 40, unit: "m3", progress_pct: 40, planned_pct: 48, status: "behind" }],
    manpower: { worker_days: 12, man_hours: 96, by_trade: [{ trade: "Mason", worker_days: 12, man_hours: 96 }] }, materials: [{ material: "Cement", unit: "bag", received: 50, used: 30 }], equipment: [],
    quality: { inspections: 2, open_defects: 1, resolved_defects: 0 }, safety: { incidents: 0, open: 0 }, issues: [], coverage: { approved_reports: 3, working_days: 3, no_work_days: 0, not_yet_approved: 1 }, photos: { count: 4 } };
  const ppr = (o) => ({ id: 1, project_id: 1, number: "TP-001-PPR-01", title: "November", cutoff_date: "2026-11-30", status: "draft", generated_at: "2026-11-25T08:00:00", approved_at: null, return_reason: null, updated_at: "u1", content, sources: [11, 12], ...o });
  const dp = { params: { pid: "1", prid: "1" } };
  setup({ project, ppr: ppr() }, dp);
  const approveBtn = />Approve<\/button>/;
  let ph = html("PprDetailPage", { user: U.site });
  let x = clean(ph);
  need(x, "November", "Written sections", "Save text", "Generate / refresh from approved reports", "Submit for approval", "Delete draft", "Mason", "Cement", "42.5%", "2 reports");
  assert.ok(!approveBtn.test(ph));
  setup({ project, ppr: ppr({ status: "submitted" }) }, dp);
  ph = html("PprDetailPage", { user: MGR });
  need(clean(ph), "Request corrections");
  assert.ok(approveBtn.test(ph) && !text(ph).includes("Generate / refresh"));
  setup({ project: { ...project, approval_policy: "admin_only" }, ppr: ppr({ status: "submitted" }) }, dp);
  assert.ok(!approveBtn.test(html("PprDetailPage", { user: U.manager })));                          // manager cannot approve under admin_only
  setup({ project, ppr: ppr({ status: "approved", approved_at: "2026-11-26T09:00:00", approved_pdf_path: "x", frozen: true }) }, dp);
  x = clean(html("PprDetailPage", { user: MGR }));
  need(x, "content and PDF are frozen", "Approved PDF");
  assert.ok(!x.includes("Save text") && !x.includes("Submit for approval"));
  setup({ project, ppr: ppr({ content: {}, generated_at: null }) }, dp);
  need(clean(html("PprDetailPage", { user: U.site })), "Not generated yet");
});

test("users: list, roles explained, new-user button", (t) => {
  if (skip(t)) return;
  setup({ users: [{ id: 2, name: "Sam Site", email: "site@x.io", roles: ["site_team"], is_active: true }, { id: 9, name: "", email: "gone@x.io", roles: ["manager"], is_active: false }],
          roles: [{ name: "site_team", description: "Site Team", permissions: ["a", "b"] }, { name: "admin", description: "Admin", permissions: ["a"] }] });
  const x = clean(html("UsersPage", { user: U.admin }));
  need(x, "Users and roles", "Sam Site", "site@x.io", "Deactivated", "Reset password", "New user", "What the roles allow", "2 permissions");
});

test("templates: list and editor (existing, published, new)", (t) => {
  if (skip(t)) return;
  setup({ templates: [{ id: 3, key: "hse", title: "HSE", description: "Client HSE", display_type: "form", appear_on: "both", status: "published", version: 2 }] });
  need(clean(html("TemplatesPage", { user: MGR })), "Section templates", "HSE", "v2", "Published", "Daily and weekly", "New template");
  const tpl = { id: 3, key: "hse", title: "HSE", description: "", display_type: "form", appear_on: "daily", aggregation_mode: "none", status: "published", version: 2, covers_builtin_key: null,
    fields: [{ key: "toolbox_talk", label: "Toolbox talk", type: "text", required: true, options: [] }, { key: "level", label: "Level", type: "dropdown", required: false, options: ["low", "high"] }] };
  setup({ template: tpl, "template-versions": [{ version: 2, is_current: true }, { version: 1, is_current: false }] }, { params: { id: "3" } });
  const h = html("TemplateEditorPage", { user: MGR });
  const x = clean(h);
  need(x, "Version 2", "Save as new version", "creates a new version", "Toolbox talk", "Preview", "Current", "Earlier", "Archive", "Add field");
  assert.match(h, /value="toolbox_talk"/);
  assert.match(h, /disabled=""[^>]*value="hse"|value="hse"[^>]*disabled=""/);                         // key cannot change after creation
  assert.match(h, /<option value="high"[^>]*>high<\/option>/);                                       // dropdown options reach the preview
  setup({}, { params: { id: "new" } });
  need(clean(html("TemplateEditorPage", { user: MGR })), "New section template", "Add field", "Save");
  setup({ template: { ...tpl, status: "archived" } }, { params: { id: "3" } });
  need(clean(html("TemplateEditorPage", { user: MGR })), "Archived templates cannot be edited");
});

test("section setup: configured sections start from saved state, preview follows it", (t) => {
  if (skip(t)) return;
  const sections = [
    { key: "summary", source: "builtin", title: "Site & report information", order: 10, enabled: true, required: false },
    { key: "activities", source: "builtin", title: "Activities", order: 20, enabled: true, required: false },
    { key: "equipment", source: "builtin", title: "Equipment", order: 70, enabled: true, required: false },
    { key: "hse", source: "configured", title: "Site HSE", order: 100, enabled: true, required: true, appear_on: "daily", version: 2, template_id: 3 },
    { key: "weekly_notes", source: "configured", title: "Weekly notes", order: 110, enabled: false, required: false, appear_on: "weekly", version: 1, template_id: 4 },
  ];
  setup({ "admin-sections": { sections, pdf: { hidden_keys: ["equipment"], section_order: [] }, notice: "Changes apply to weeks created from now on.", editor_preview: [] }, project }, { params });
  const h = html("SectionConfigPage", { user: MGR });
  const x = clean(h);
  need(x, "Extra sections", "Site HSE", "Weekly notes", "PDF layout", "Show Equipment", "Daily editor preview", "Changes apply to weeks created from now on.");
  assert.match(x, /1\. Site & report information/);
  assert.ok(x.includes("Site HSE") && x.match(/\d\. Site HSE/));                                      // enabled + daily => in the editor preview
  assert.ok(!/\d\. Weekly notes/.test(x));                                                           // disabled and weekly-only => not in the daily preview
  const equipment = h.match(/<input[^>]*type="checkbox"[^>]*>(?=[^<]*<span>Show Equipment)/);
  assert.ok(equipment === null || !/checked=""/.test(equipment[0]));                                  // hidden from the PDF => unchecked
});

test("permissions grid starts from the stored rules", (t) => {
  if (skip(t)) return;
  const sections = [{ key: "materials", source: "builtin", title: "Materials", order: 60 }, { key: "safety", source: "builtin", title: "Safety", order: 90 }, { key: "off", source: "configured", enabled: false, title: "Off", order: 100 }];
  setup({ "admin-sections": { sections, pdf: { hidden_keys: [], section_order: [] }, notice: "" }, "section-permissions": [{ id: 1, role_name: "site_team", section_key: "materials", can_view: true, can_edit: false }, { id: 2, role_name: "stakeholder", section_key: "safety", can_view: false, can_edit: false }], project }, { params });
  const h = html("PermissionsPage", { user: MGR });
  need(clean(h), "Section permissions", "Materials", "Safety", "Administrators always have full access");
  assert.ok(!text(h).includes("Off Default"));                                                       // disabled extra sections are not offered
  assert.match(h, /id="p-materials-site_team"[^>]*>(?:<option[^>]*>[^<]*<\/option>)*?<option value="view" selected/);
  assert.match(h, /id="p-safety-stakeholder"[^>]*>(?:<option[^>]*>[^<]*<\/option>)*?<option value="none" selected/);
  assert.match(h, /id="p-materials-manager"[^>]*>(?:<option[^>]*>[^<]*<\/option>)*?<option value="default" selected/);
});

test("members, reporting setup and branding", (t) => {
  if (skip(t)) return;
  setup({ project, members: [{ user_id: 2, name: "Sam Site", email: "site@x.io", roles: ["site_team"], role_in_project: "Site engineer" }] }, { params });
  const mh = html("MembersPage", { user: MGR });
  need(clean(mh), "Project members", "Sam Site", "Site engineer", "Add member");
  assert.ok(hasLabel(mh, "Remove site@x.io"));
  setup({ project, profile: { working_days: [0, 1, 2, 3, 4], week_start_day: 0, timezone: "Africa/Nairobi" } }, { params });
  const h = html("ReportingConfigPage", { user: MGR });
  const x = clean(h);
  need(x, "Reporting setup", "Working days", "Approval policy", "A manager approves", "apply to reporting weeks created from now on");
  assert.equal((h.match(/checked=""/g) || []).length, 6);                                            // 5 working days + the current policy
  setup({ project: { ...project, pdf_theme_color: "#0A5C36", has_logo: false } }, { params });
  let b = html("BrandingPage", { user: MGR });
  need(clean(b), "PDF branding", "No logo yet", "Upload logo", "Save colour");
  assert.match(b, /value="#0A5C36"/);
  setup({ project: { ...project, has_logo: true } }, { params });
  need(clean(html("BrandingPage", { user: MGR })), "Replace logo", "Remove");
});

test("settings: profile, password, notifications, and system status only for user managers", (t) => {
  if (skip(t)) return;
  setup({ prefs: [{ type: "report_submitted", in_app: true, email: false }, { type: "report_approved", in_app: true, email: true }], health: { status: "ok", checks: { database: "ok", storage: "ok", pdf: "ok", jobs: "inline" } } });
  let h = html("SettingsPage", { user: U.admin });
  let x = clean(h);
  need(x, "Profile", "Ada Admin", "Change password", "Notifications", "Report submitted", "System status", "Healthy", "Inline");
  assert.equal((h.match(/checked=""/g) || []).length, 3);                                            // 2 in-app + 1 email
  x = clean(html("SettingsPage", { user: U.site }));
  need(x, "Change password", "Notifications");
  assert.ok(!x.includes("System status"));
});

test("project wizard starts with only the essentials", (t) => {
  if (skip(t)) return;
  setup({});
  const h = html("ProjectWizardPage", { user: MGR });
  const x = clean(h);
  need(x, "New project", "Only the first step is required", "1. Basics", "People", "Dates and reporting", "Approval and sections", "Review", "Project name", "Reference", "Continue");
  assert.match(h, /aria-current="step"/);
});

test("app shell offers the complete, role-aware navigation", (t) => {
  if (skip(t)) return;
  setup({ notifications: { data: [], unread: 0 }, project }, { matches: { "/projects/:pid": { params: { pid: "1" } } } });
  const x = clean(html("AppShell", { user: MGR }));
  need(x, "Progress", "Safety", "Quality", "Issues", "Stakeholders", "Documents", "Progress reports", "History", "Project setup", "Sections", "Members", "Section permissions", "Reporting setup", "PDF branding", "Administration", "Section templates", "Settings");
  assert.ok(!x.includes("Users & roles"));
  const siteX = clean(html("AppShell", { user: U.site }));
  assert.ok(!siteX.includes("Project setup") && !siteX.includes("Administration") && !siteX.includes("History") && siteX.includes("Settings"));
  assert.ok(clean(html("AppShell", { user: U.admin })).includes("Users & roles"));
});

import { saveDraft } from "../src/lib/draftStore.js";

test("daily editor offers edits kept on this device, warns when the server moved on, never offers on a locked report", (t) => {
  if (skip(t)) return;
  const m = {};
  const store = { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } };
  globalThis.localStorage = store;
  try {
    const pending = { version: 3, sections: [{ key: "activities", source: "builtin", rows: [{ name: "Offline pour" }] }, { key: "report_title", source: "header", value: "T" }] };
    saveDraft(12, pending, 3, store);
    setup({ editor: editorPayload(), workflow: workflow(["submit"]), attachments: [] }, { params: { rid: "12" } });
    const h = html("DailyEditorPage", { user: U.site });
    need(clean(h), "Unsaved changes found on this device", "Sections: activities, summary", "never saved to the server", "Restore my changes", "Discard them");
    saveDraft(12, pending, 2, store);                                                                  // stored against an older server version
    need(clean(html("DailyEditorPage", { user: U.site })), "changed on the server after that", "replace those sections");
    setup({ editor: editorPayload({ editable: false, lock_reason: "locked" }), workflow: workflow([]), attachments: [] }, { params: { rid: "12" } });
    assert.ok(!clean(html("DailyEditorPage", { user: U.site })).includes("Unsaved changes found on this device"));
    delete m["crs.draft.12"];
    setup({ editor: editorPayload(), workflow: workflow(["submit"]), attachments: [] }, { params: { rid: "12" } });
    assert.ok(!clean(html("DailyEditorPage", { user: U.site })).includes("Unsaved changes found"));
  } finally { delete globalThis.localStorage; }
});
