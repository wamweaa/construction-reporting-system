import test from "node:test";
import assert from "node:assert/strict";
import { validateDraft, validateWeek } from "../src/lib/validation.js";
import { initialDraft } from "../src/lib/sections.js";
import { buildDayCards } from "../src/lib/dayCards.js";
import { COVERAGE, makeSections } from "./fixtures.js";

const run = (patch, over) => {
  const s = makeSections(over);
  const d = initialDraft(s);
  Object.assign(d, patch(d));
  return validateDraft(s, d);
};

test("required fields, negatives, whole numbers", () => {
  const r = run(() => ({ manpower: [{ _key: "m", trade: "", headcount: "-2", hours_worked: "x" }, { _key: "n", trade: "Mason", headcount: "2.5" }] }));
  const msgs = r.blocking.map((b) => `${b.row}.${b.field}:${b.message}`);
  assert.ok(msgs.includes("0.trade:Trade is required"));
  assert.ok(msgs.includes("0.headcount:Headcount: Must not be negative"));
  assert.ok(msgs.includes("0.hours_worked:Hours worked: Enter a number"));
  assert.ok(msgs.includes("1.headcount:Headcount: Enter a whole number"));
});

test("blank rows are ignored", () => {
  const r = run(() => ({ activities: [{ _key: "a", name: "", code: "" }] }));
  assert.equal(r.blocking.length, 0);
});

test("materials closing balance cannot go negative (same rule as the server)", () => {
  const r = run(() => ({ materials: [{ _key: "m", material: "Cement", opening: 10, received: 5, used: 20 }] }));
  assert.deepEqual(r.blocking.map((b) => b.field), ["used"]);
});

test("warnings do not block: >24h, more than planned, nothing recorded", () => {
  const r = run(() => ({ manpower: [{ _key: "m", trade: "Mason", hours_worked: 30 }], activities: [{ _key: "a", name: "Pour", planned_qty: 10, completed_qty: 12 }] }));
  assert.equal(r.blocking.length, 0);
  assert.deepEqual(r.warnings.map((w) => w.message).sort(), ["Completed is more than planned", "More than 24 hours in one day", "Weather not recorded"].sort());
  const empty = run(() => ({}));
  assert.ok(empty.warnings.some((w) => w.sectionKey === "activities") && empty.warnings.some((w) => w.sectionKey === "manpower"));
});

test("a no-work day needs a reason and ignores activity rows", () => {
  const r = run((d) => ({ summary: { ...d.summary, day_state: "no_work", no_work_reason: null }, manpower: [{ _key: "m", trade: "" , headcount: -1 }] }));
  assert.deepEqual(r.blocking.map((b) => b.field), ["no_work_reason"]);
  assert.equal(r.warnings.length, 0);
});

test("configured: required section empty blocks; partially filled needs its required fields; numbers checked", () => {
  const fields = [{ key: "toolbox_talk", label: "Toolbox talk", type: "text", required: true }, { key: "incidents", label: "Incidents", type: "integer", required: false }];
  const empty = run(() => ({}), { custom_hse_v2: { required: true, fields } });
  assert.ok(empty.blocking.some((b) => b.sectionKey === "custom_hse_v2" && /required/.test(b.message)));
  const partial = run(() => ({ custom_hse_v2: { incidents: "-1" } }), { custom_hse_v2: { fields } });
  assert.deepEqual(partial.blocking.map((b) => b.message).sort(), ["Incidents: Must not be negative", "Toolbox talk is required"]);
});

test("week validation: missing days warn, unapproved dailies block approval, stale totals warn", () => {
  const cards = buildDayCards(COVERAGE, "2026-11-27");
  const r = validateWeek(cards, { weekly_stale: true });
  assert.deepEqual(r.warnings.map((w) => w.message), ["Mon 23 Nov has no report", "Fri 27 Nov has no report", "Weekly totals are out of date - regenerate them"]);
  assert.deepEqual(r.blocking.map((b) => b.reportId), [12, 13]);
  assert.ok(r.blocking.every((b) => b.forApproval));
});

import { issuesBySection, mergeIssues } from "../src/lib/validation.js";

test("issues are grouped per section/row/field and server errors win", () => {
  const client = issuesBySection({ blocking: [
    { sectionKey: "manpower", row: 0, field: "trade", message: "Trade is required" },
    { sectionKey: "manpower", row: 0, field: "headcount", message: "Must not be negative" },
    { sectionKey: "custom", field: "toolbox_talk", message: "Required" },
    { sectionKey: "custom", message: "Section required" }] });
  assert.deepEqual(client.manpower.rows, { 0: { trade: "Trade is required", headcount: "Must not be negative" } });
  assert.deepEqual(client.custom, { rows: {}, fields: { toolbox_talk: "Required" }, general: ["Section required"] });
  const merged = mergeIssues(client.manpower, { rows: { 0: { headcount: "Server says no" } }, fields: {}, general: ["Boom"] });
  assert.deepEqual(merged.rows[0], { trade: "Trade is required", headcount: "Server says no" });
  assert.deepEqual(merged.general, ["Boom"]);
  assert.deepEqual(mergeIssues(undefined, undefined), { rows: {}, fields: {}, general: [] });
});
