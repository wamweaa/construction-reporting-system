import test from "node:test";
import assert from "node:assert/strict";
import { REGISTERS, emptyForm, rowToForm, summaryCards, toPayload, validateForm } from "../src/lib/registers.js";
import { pprActions, isEditable } from "../src/lib/ppr.js";
import { KEY_RE, blankTemplate, fromServer, moveField, parseOptions, previewSection, slugify, toPayload as tplPayload, validateTemplate } from "../src/lib/templates.js";
import { buildPreview, effectivePdfOrder, moveConfigured, movePdfKey, toSavePayload, updateSection } from "../src/lib/sectionConfig.js";
import { cellLevel, matrixToRules, rulesToMatrix, setCell } from "../src/lib/permissionsMatrix.js";
import { passwordProblems } from "../src/lib/password.js";
import { clearDraft, describeDraft, loadDraft, saveDraft } from "../src/lib/draftStore.js";
import { applyPayloadToDraft, buildSavePayload } from "../src/lib/payload.js";
import { initialDraft } from "../src/lib/sections.js";
import { accountNav, adminNav, mainNav, projectAdminNav, projectNav } from "../src/lib/permissions.js";
import { makeSections } from "./fixtures.js";

const memStore = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; }, m }; };

// ---------------------------------------------------------------- registers
test("registers: forms validate against the same enums the API enforces", () => {
  const c = REGISTERS.issues;
  assert.deepEqual(validateForm(c, emptyForm(c)), { title: "Required" });
  assert.equal(emptyForm(c).priority, "medium");
  assert.deepEqual(validateForm(c, { ...emptyForm(c), title: "x", priority: "urgent", due_date: "31/12/2026" }), { priority: "Choose one of the options", due_date: "Enter a valid date" });
  assert.deepEqual(validateForm(c, { ...emptyForm(c), title: "x", category: "y".repeat(61) }), { category: "At most 60 characters" });
  for (const r of Object.values(REGISTERS)) for (const f of r.fields) if (f.type === "select") assert.ok(f.options.length >= 2, `${r.path}.${f.key}`);
});

test("registers: create omits empty fields; update clears optional ones with null", () => {
  const c = REGISTERS.issues;
  const form = { ...emptyForm(c), title: " Crane ", responsible: "" };
  assert.deepEqual(toPayload(c, form), { title: "Crane", priority: "medium", status: "open" });
  assert.deepEqual(toPayload(c, { ...rowToForm(c, { title: "Crane", responsible: null, priority: "high", status: "open" }), responsible: "" }, { update: true }),
    { title: "Crane", description: null, category: null, priority: "high", status: "open", responsible: null, due_date: null, location: null });
  const d = REGISTERS["quality-defects"];
  assert.deepEqual(toPayload(d, { ...emptyForm(d), description: "Honeycomb", inspection_id: "7" }), { description: "Honeycomb", severity: "medium", status: "open", inspection_id: 7 });
  assert.equal(toPayload(d, { ...emptyForm(d), description: "x", inspection_id: "" }, { update: true }).inspection_id, null);
});

test("registers: summary cards use the API summary and flag what needs attention", () => {
  const cards = summaryCards(REGISTERS.issues, { total: 5, by_status: { open: 2, in_progress: 1, resolved: 2 }, open_critical: 1, overdue: 0 });
  assert.deepEqual(cards.map((c) => [c.label, c.value, c.tone]), [["Total", 5, undefined], ["Open", 3, undefined], ["Critical and open", 1, "danger"], ["Overdue", 0, undefined], ["Resolved", 2, undefined]]);
  assert.deepEqual(summaryCards(REGISTERS["quality-inspections"], { total: 3, by_status: {} }).map((c) => c.label), ["Total"]);
  assert.deepEqual(summaryCards(REGISTERS.issues, null), []);
});

// ---------------------------------------------------------------- PPR
test("ppr actions follow status, permission and approval policy", () => {
  const mgr = { roles: ["manager"], permissions: ["report.edit", "report.submit", "report.review", "report.approve"] };
  const site = { roles: ["site_team"], permissions: ["report.edit", "report.submit"] };
  const admin = { roles: ["admin"], permissions: [] };
  const draft = { status: "draft", generated_at: null };
  assert.deepEqual(pprActions(draft, site), ["generate", "delete"]);                       // cannot submit before generating
  assert.deepEqual(pprActions({ ...draft, generated_at: "x" }, site), ["generate", "submit", "delete"]);
  assert.deepEqual(pprActions({ status: "submitted", generated_at: "x" }, mgr), ["return", "approve"]);
  assert.deepEqual(pprActions({ status: "submitted" }, mgr, "admin_only"), ["return"]);
  assert.deepEqual(pprActions({ status: "submitted" }, admin, "both_required"), ["return", "approve"]);
  assert.deepEqual(pprActions({ status: "submitted" }, site), []);
  assert.deepEqual(pprActions({ status: "approved", generated_at: "x" }, admin), []);       // approved is immutable
  assert.equal(isEditable({ status: "corrections_required" }), true);
});

// ---------------------------------------------------------------- templates
test("template builder: keys, validation and payload mirror the backend", () => {
  assert.equal(slugify("Toolbox Talk (daily)"), "toolbox_talk_daily");
  assert.equal(slugify("2nd shift"), "f_2nd_shift");
  assert.ok(KEY_RE.test(slugify("Visitors log")));
  const t = { ...blankTemplate(), title: "", key: "activities", fields: [{ key: "aa", label: "", type: "dropdown", optionsText: "", required: false }, { key: "aa", label: "B", type: "text", optionsText: "" }] };
  const { ok, errors } = validateTemplate(t);
  assert.equal(ok, false);
  assert.deepEqual([errors.title, errors.key], ["Required", "That name is used by a built-in section"]);
  assert.deepEqual(errors.fields[0], { label: "Required", options: "Add at least one option" });
  assert.deepEqual(errors.fields[1], { key: "Duplicate key" });
  const good = { ...blankTemplate(), title: "HSE", key: "hse_check", fields: [{ key: "level", label: " Level ", type: "dropdown", required: true, optionsText: "low\n\n high \n" }, { key: "note", label: "Note", type: "text", optionsText: "ignored" }] };
  assert.equal(validateTemplate(good).ok, true);
  assert.deepEqual(tplPayload(good).fields, [{ key: "level", label: "Level", type: "dropdown", required: true, options: ["low", "high"] }, { key: "note", label: "Note", type: "text", required: false }]);
  assert.equal(tplPayload(good).key, "hse_check");
  assert.equal("key" in tplPayload({ ...good, id: 4 }), false);                            // a key never changes after creation
  assert.deepEqual(parseOptions("a\n b \n\n"), ["a", "b"]);
});

test("template builder: server round trip, reorder, live preview shape", () => {
  const t = fromServer({ id: 3, key: "k_x", title: "T", description: null, display_type: "form", appear_on: "daily", aggregation_mode: "none", status: "published", version: 2,
    fields: [{ key: "a", label: "A", type: "dropdown", required: true, options: ["x", "y"] }, { key: "b", label: "B", type: "text", required: false, options: [] }] });
  assert.equal(t.fields[0].optionsText, "x\ny");
  assert.deepEqual(moveField(t.fields, 0, 1).map((f) => f.key), ["b", "a"]);
  assert.equal(moveField(t.fields, 0, -1), t.fields);
  const p = previewSection(t);
  assert.deepEqual(p.fields[0].options, ["x", "y"]);
  assert.equal(p.source, "configured");
});

// ---------------------------------------------------------------- section config
const SECTIONS = [
  { key: "summary", source: "builtin", title: "Info", order: 10 }, { key: "activities", source: "builtin", title: "Activities", order: 20 },
  { key: "hse", source: "configured", title: "HSE", order: 100, enabled: true, required: false, appear_on: "daily" },
  { key: "visitors_log", source: "configured", title: "Visitors", order: 110, enabled: true, required: true, appear_on: "both" },
  { key: "weekly_notes", source: "configured", title: "Weekly", order: 120, enabled: true, appear_on: "weekly" },
  { key: "legacy", source: "configured", title: "Legacy", order: 130, enabled: true, appear_on: "daily", covered_by_builtin: true },
];
test("section config: reorder, live preview and save payload", () => {
  const moved = moveConfigured(SECTIONS, "visitors_log", -1);
  assert.deepEqual(moved.filter((s) => s.source === "configured").sort((a, b) => a.order - b.order).map((s) => [s.key, s.order]), [["visitors_log", 100], ["hse", 110], ["weekly_notes", 120], ["legacy", 130]]);
  assert.equal(moveConfigured(SECTIONS, "hse", -1), SECTIONS);                              // already first
  const off = updateSection(SECTIONS, "hse", { enabled: false });
  assert.deepEqual(buildPreview(off).map((s) => s.key), ["summary", "activities", "visitors_log"]);   // not weekly-only, not covered, not disabled
  const payload = toSavePayload(moved, new Set(["weather", "activities"]), ["issues", "activities"]);
  assert.deepEqual(payload.pdf, { hidden_keys: ["activities", "weather"], section_order: ["issues", "activities"] });
  assert.deepEqual(payload.sections[0], { key: "hse", enabled: true, required: false, order_index: 110, display_name: "HSE" });   // no origTitle => treated as renamed
  const same = toSavePayload(SECTIONS.map((x) => ({ ...x, origTitle: x.title })), new Set(), []);
  assert.equal("display_name" in same.sections[0], false);                                    // untouched names are not pinned
  assert.equal(toSavePayload(updateSection(SECTIONS.map((x) => ({ ...x, origTitle: x.title })), "hse", { title: "  " }), new Set(), []).sections[0].display_name, null);
  assert.deepEqual(effectivePdfOrder(SECTIONS, ["activities", "zzz"]).slice(0, 3), ["activities", "summary", "hse"]);
  assert.deepEqual(movePdfKey(["a", "b", "c"], "c", -1), ["a", "c", "b"]);
});

// ---------------------------------------------------------------- permissions matrix
test("permissions matrix: rules <-> grid, default means no rule", () => {
  const rules = [{ role_name: "site_team", section_key: "materials", can_view: true, can_edit: false }, { role_name: "stakeholder", section_key: "safety", can_view: false, can_edit: false },
    { role_name: "manager", section_key: "materials", can_view: true, can_edit: true }];
  const m = rulesToMatrix(rules);
  assert.equal(cellLevel(m, "materials", "site_team"), "view");
  assert.equal(cellLevel(m, "safety", "stakeholder"), "none");
  assert.equal(cellLevel(m, "equipment", "manager"), "default");
  assert.deepEqual(matrixToRules(m), [rules[2], rules[0], rules[1]]);                       // sorted by section then role
  const cleared = setCell(setCell(m, "safety", "stakeholder", "default"), "materials", "manager", "edit");
  assert.equal("safety" in cleared, false);                                                  // empty sections vanish
  assert.equal(matrixToRules(cleared).length, 2);
  assert.equal("safety" in m, true);                                                         // input is not mutated
});

test("password policy mirrors the server", () => {
  assert.deepEqual(passwordProblems("short"), ["At least 10 characters", "Letters and numbers"]);
  assert.deepEqual(passwordProblems("onlyletters!!"), ["Letters and numbers"]);
  assert.deepEqual(passwordProblems("a@b.cd12345", "A@B.CD12345"), ["Must differ from the email"]);
  assert.deepEqual(passwordProblems("LongPass12345"), []);
});

// ---------------------------------------------------------------- offline drafts
test("draft store: keeps the pending payload on the device and clears it when nothing is pending", () => {
  const s = memStore();
  assert.equal(loadDraft(5, s), null);
  const payload = { version: 4, sections: [{ key: "activities", source: "builtin", rows: [{ name: "Pour" }] }, { key: "report_title", source: "header", value: "T" }] };
  assert.equal(saveDraft(5, payload, 4, s), true);
  const d = loadDraft(5, s);
  assert.equal(d.baseVersion, 4);
  assert.equal("version" in d.payload, false);                           // the version is restored from the server, never replayed
  assert.deepEqual(describeDraft(d, 4), { sections: ["activities", "summary"], conflict: false, savedAt: d.savedAt });
  assert.equal(describeDraft(d, 6).conflict, true);                      // someone saved while this device was offline
  assert.equal(saveDraft(5, null, 4, s), false);
  assert.equal(loadDraft(5, s), null);
  s.setItem("crs.draft.6", "{broken"); assert.equal(loadDraft(6, s), null);
  s.setItem("crs.draft.7", JSON.stringify({ payload: { sections: [] } })); assert.equal(loadDraft(7, s), null);
  const full = { getItem() { return null; }, setItem() { throw new Error("quota"); }, removeItem() {} };
  assert.equal(saveDraft(5, payload, 4, full), false);                   // quota errors never crash editing
  clearDraft(5, s);
});

test("restoring a stored draft reproduces exactly the edits that were pending", () => {
  const sections = makeSections({ custom_hse_v2: { existing_values: { toolbox_talk: "Lifting", incidents: 2 } } });
  const original = initialDraft(sections);
  const edited = initialDraft(sections);
  edited.manpower = [{ _key: "m", trade: "Mason", headcount: "4", hours_worked: "8" }];
  edited.summary = { ...edited.summary, report_title: "Pour day", day_state: "no_work", no_work_reason: "weather" };
  edited.custom_hse_v2 = { toolbox_talk: "Lifting", incidents: "", ppe_ok: true };
  const pending = buildSavePayload({ sections, draft: edited, original });
  assert.ok(pending.sections.length >= 4);
  const restored = applyPayloadToDraft(sections, initialDraft(sections), pending);
  assert.deepEqual(buildSavePayload({ sections, draft: restored, original }), pending);      // same diff => nothing lost, nothing invented
  assert.equal(restored.manpower[0]._key !== undefined, true);
  const back = applyPayloadToDraft(sections, restored, { sections: [{ key: "day_state", source: "header", value: "working" }] });
  assert.equal(back.summary.no_work_reason, null);                                           // switching to working drops the reason
  assert.deepEqual(applyPayloadToDraft(sections, original, { sections: [{ key: "ghost", source: "builtin", rows: [{ a: 1 }] }] }).ghost, undefined);   // unknown sections ignored
});

// ---------------------------------------------------------------- navigation
test("navigation is complete and role-aware", () => {
  const site = { roles: ["site_team"], permissions: ["project.view", "dashboard.view", "progress.view"] };
  const mgr = { roles: ["manager"], permissions: ["project.view", "dashboard.view", "progress.view", "audit.view", "project.edit", "section.admin"] };
  const admin = { roles: ["admin"], permissions: [] };
  assert.deepEqual(projectNav(1, site).map((i) => i.label), ["Overview & weeks", "Progress", "Safety", "Quality", "Issues", "Stakeholders", "Documents", "Progress reports"]);
  assert.ok(projectNav(1, mgr).some((i) => i.label === "History") && !projectNav(1, site).some((i) => i.label === "History"));
  assert.deepEqual(projectAdminNav(1, site), []);
  assert.deepEqual(projectAdminNav(1, mgr).map((i) => i.to), ["/projects/1/admin/sections", "/projects/1/admin/members", "/projects/1/admin/permissions", "/projects/1/admin/reporting", "/projects/1/admin/branding"]);
  assert.deepEqual(adminNav(mgr).map((i) => i.label), ["Section templates"]);
  assert.deepEqual(adminNav(admin).map((i) => i.label), ["Users & roles", "Section templates"]);
  assert.deepEqual(adminNav(site), []);
  assert.equal(accountNav()[0].to, "/settings");
  assert.deepEqual(mainNav(site).map((i) => i.to), ["/", "/projects"]);
});

import { emptyItem, itemPayload, itemToForm, validateItem, varianceText } from "../src/lib/progressItems.js";
import { ACTION_FILTERS, changedKeys, humanizeAction, parseJson } from "../src/lib/history.js";
import { formatBytes } from "../src/lib/format.js";

test("programme items: validation and payloads (linked items never get a manual completed quantity)", () => {
  assert.deepEqual(validateItem(emptyItem()), { name: "Required" });
  assert.deepEqual(validateItem({ ...emptyItem(), name: "x", planned_qty: "-1", weight: "abc", baseline_start: "2026-12-10", baseline_finish: "2026-12-01" }),
    { planned_qty: "Enter a number, 0 or more", weight: "Enter a number, 0 or more", baseline_finish: "Must not be before the start" });
  assert.deepEqual(itemPayload({ ...emptyItem(), name: " Piling ", planned_qty: "50", unit: "nr" }), { name: "Piling", planned_qty: 50, unit: "nr", weight: 1 });
  const orig = { name: "Piling", completed_qty: 10, planned_qty: 50, weight: 1 };
  const form = itemToForm(orig);
  assert.equal("completed_qty" in itemPayload(form, { update: true, original: orig }), false);          // untouched => not sent
  assert.equal(itemPayload({ ...form, completed_qty: "12" }, { update: true, original: orig }).completed_qty, 12);
  assert.equal(varianceText(-7.5), "-7.5%");
  assert.equal(varianceText(3), "+3%");
  assert.equal(varianceText(null), "-");
});

test("history: readable actions and changed-only diffs", () => {
  assert.equal(humanizeAction("workflow.approve_partial"), "Workflow: approve partial");
  assert.equal(humanizeAction("section_template.published"), "Template: published");
  assert.equal(humanizeAction("something.odd_thing"), "something: odd thing");
  assert.equal(ACTION_FILTERS[0][0], "");
  assert.deepEqual(changedKeys({ status: "draft", a: 1 }, { status: "submitted", a: 1, b: 2 }), [{ key: "status", before: "draft", after: "submitted" }, { key: "b", before: undefined, after: 2 }]);
  assert.deepEqual(changedKeys(null, null), []);
  assert.equal(parseJson("{bad"), null);
  assert.deepEqual(parseJson('{"a":1}'), { a: 1 });
});

test("file sizes", () => {
  assert.deepEqual([formatBytes(512), formatBytes(2048), formatBytes(2 * 1024 * 1024), formatBytes(-1)], ["512 B", "2.0 KB", "2.0 MB", "-"]);
});

import { STEPS, buildPlan, createBody, emptyWizard, stepsValid, validateStep } from "../src/lib/wizard.js";

test("wizard: only the essentials are required; the plan contains just what was changed", () => {
  const d = emptyWizard();
  assert.equal(STEPS.length, 5);
  assert.deepEqual(validateStep(0, d), { name: "Required", reference: "Required" });
  assert.deepEqual(validateStep(0, { ...d, name: "A", reference: "bad ref!" }), { reference: "Letters, digits, dot, dash or underscore" });
  assert.deepEqual(validateStep(2, { ...d, working_days: [], start_date: "2026-12-10", planned_completion: "2026-12-01" }), { working_days: "Choose at least one working day", planned_completion: "Must not be before the start date" });
  assert.equal(stepsValid({ ...d, name: "Tower", reference: "TW-1" }), true);
  assert.deepEqual(buildPlan({ ...d, name: "T", reference: "R" }).map((s) => s.id), ["create"]);                     // defaults: just create
  const full = { ...d, members: [4, 9], planned_completion: "2027-06-01", week_start_day: 6, templates: ["hse"] };
  assert.deepEqual(buildPlan(full, { canAdmin: true }).map((s) => s.id), ["create", "settings", "profile", "member:4", "member:9", "sections"]);
  assert.equal(buildPlan(full, { canAdmin: false }).some((s) => s.id === "sections"), false);                        // no section.admin => skipped
  assert.deepEqual(createBody({ ...d, name: " Tower ", reference: " TW-1 ", client: "", start_date: "2026-12-01" }), { name: "Tower", reference: "TW-1", start_date: "2026-12-01" });
});
