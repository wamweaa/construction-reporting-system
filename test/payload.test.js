import test from "node:test";
import assert from "node:assert/strict";
import { buildSavePayload, isDirty } from "../src/lib/payload.js";
import { initialDraft } from "../src/lib/sections.js";
import { makeSections } from "./fixtures.js";

function setup(over) {
  const sections = makeSections(over);
  return { sections, original: initialDraft(sections), draft: initialDraft(sections) };
}

test("no edits -> nothing to save", () => {
  const { sections, draft, original } = setup();
  assert.equal(buildSavePayload({ sections, draft, original, version: 3 }), null);
  assert.equal(isDirty({ sections, draft, original }), false);
});

test("typed numbers become numbers; ids, client keys, computed and derived fields never reach the server", () => {
  const { sections, draft, original } = setup({ manpower: { existing_values: [{ id: 1, trade: "Mason", headcount: 4, hours_worked: 8, man_hours: 32 }] } });
  const o = initialDraft(sections);
  const d = initialDraft(sections);
  d.manpower[0].headcount = "5";
  d.manpower.push({ _key: "n", trade: " Carpenter ", headcount: "2", hours_worked: "7.5", man_hours: 15 });
  const p = buildSavePayload({ sections, draft: d, original: o, version: 7 });
  assert.deepEqual(p, { version: 7, sections: [{ key: "manpower", source: "builtin", rows: [
    { contractor: null, trade: "Mason", headcount: 5, hours_worked: 8 },
    { contractor: null, trade: "Carpenter", headcount: 2, hours_worked: 7.5 },
  ] }] });
});

test("blank rows are dropped and removing every row clears the section", () => {
  const base = { activities: { existing_values: [{ id: 1, name: "Excavation", completed_qty: 4 }] } };
  const sections = makeSections(base);
  const original = initialDraft(sections), draft = initialDraft(sections);
  draft.activities.push({ _key: "x", name: "", code: "  " });
  assert.equal(buildSavePayload({ sections, draft, original }), null);                // blank row alone is not a change
  draft.activities = [];
  assert.deepEqual(buildSavePayload({ sections, draft, original }).sections, [{ key: "activities", source: "builtin", rows: [] }]);
});

test("only changed sections are sent", () => {
  const { sections, draft, original } = setup();
  draft.weather = [{ _key: "w", morning: "Sunny", temp_am: "22" }];
  const p = buildSavePayload({ sections, draft, original });
  assert.deepEqual(p.sections.map((s) => s.key), ["weather"]);
  assert.equal(p.sections[0].rows[0].temp_am, 22);
  assert.equal("version" in p, false);
});

test("header: title/summary, and day state travels with its reason", () => {
  const { sections, draft, original } = setup();
  draft.summary = { ...draft.summary, report_title: " Pour day ", executive_summary: "" };
  assert.deepEqual(buildSavePayload({ sections, draft, original }).sections, [{ key: "report_title", source: "header", value: "Pour day" }]);

  draft.summary = { ...original.summary, day_state: "no_work", no_work_reason: "public_holiday" };
  assert.deepEqual(buildSavePayload({ sections, draft, original }).sections, [
    { key: "day_state", source: "header", value: "no_work" }, { key: "no_work_reason", source: "header", value: "public_holiday" }]);

  const back = { ...sections.find((s) => s.key === "summary"), existing_values: { day_state: "no_work", no_work_reason: "weather" } };
  const sections2 = sections.map((s) => (s.key === "summary" ? back : s));
  const orig2 = initialDraft(sections2), draft2 = initialDraft(sections2);
  draft2.summary = { ...draft2.summary, day_state: "working", no_work_reason: null };
  assert.deepEqual(buildSavePayload({ sections: sections2, draft: draft2, original: orig2 }).sections, [{ key: "day_state", source: "header", value: "working" }]);
});

test("configured sections send only changed fields; clearing sends null; booleans keep false", () => {
  const { sections, draft, original } = setup({ custom_hse_v2: { existing_values: { toolbox_talk: "Lifting", incidents: 1 } } });
  const o = initialDraft(sections), d = initialDraft(sections);
  d.custom_hse_v2 = { toolbox_talk: "Lifting", incidents: "", ppe_ok: false, severity: "low" };
  const p = buildSavePayload({ sections, draft: d, original: o });
  assert.deepEqual(p.sections, [{ key: "custom_hse_v2", source: "configured", week_section_id: 12,
    values: { incidents: null, ppe_ok: false, severity: "low" } }]);
});

test("sections the user cannot edit are never sent", () => {
  const { sections, draft, original } = setup({ weather: { can_edit: false } });
  draft.weather = [{ _key: "w", morning: "Rain" }];
  assert.equal(buildSavePayload({ sections, draft, original }), null);
});

test("junk numbers are passed through as text so the server reports them against the field", () => {
  const { sections, draft, original } = setup();
  draft.manpower = [{ _key: "m", trade: "Mason", headcount: "four" }];
  assert.equal(buildSavePayload({ sections, draft, original }).sections[0].rows[0].headcount, "four");
});

import { buildWeeklyPayload } from "../src/lib/payload.js";

test("weekly payload: summary and changed weekly sections only; null when untouched", () => {
  const sections = makeSections({ custom_hse_v2: { existing_values: { toolbox_talk: "Lifting" } } });
  const original = initialDraft(sections), draft = initialDraft(sections);
  assert.equal(buildWeeklyPayload({ sections, draft, original, summary: "a", originalSummary: "a", version: 2 }), null);
  draft.custom_hse_v2 = { toolbox_talk: "Lifting", incidents: "2" };
  assert.deepEqual(buildWeeklyPayload({ sections, draft, original, summary: " New summary ", originalSummary: null, version: 2 }),
    { executive_summary: "New summary", sections: [{ key: "custom_hse_v2", values: { incidents: 2 } }], version: 2 });
  assert.deepEqual(buildWeeklyPayload({ sections, draft: original, original, summary: "", originalSummary: "was set" }), { executive_summary: null });
});
