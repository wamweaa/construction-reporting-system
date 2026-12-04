import test from "node:test";
import assert from "node:assert/strict";
import {
  blankRow, canHide, derive, hasData, hiddenWithData, initialDraft, pickerOptions, reportCompletion, sectionStatus, visibleSections,
} from "../src/lib/sections.js";
import { makeSections } from "./fixtures.js";

const keys = (l) => l.map((s) => s.key);

test("a fresh daily shows only the essential sections", () => {
  const s = makeSections();
  assert.deepEqual(keys(visibleSections(s, initialDraft(s))), ["summary", "activities", "manpower", "weather", "issues"]);
});

test("sections that already hold data are always visible, in order", () => {
  const s = makeSections({ materials: { existing_values: [{ material: "Cement", used: 2 }] }, custom_hse_v2: { existing_values: { ppe_ok: true } } });
  assert.deepEqual(keys(visibleSections(s, initialDraft(s))), ["summary", "activities", "manpower", "weather", "issues", "materials", "custom_hse_v2"]);
});

test("Add Section opens a section; required sections cannot be hidden", () => {
  const s = makeSections({ custom_hse_v2: { required: true } });
  const d = initialDraft(s);
  assert.ok(keys(visibleSections(s, d)).includes("custom_hse_v2"));                          // required => always shown
  assert.ok(keys(visibleSections(s, d, { opened: ["visitors"] })).includes("visitors"));
  assert.equal(keys(visibleSections(s, d, { hidden: ["summary", "custom_hse_v2", "weather"] })).includes("summary"), true);
  assert.equal(keys(visibleSections(s, d, { hidden: ["summary", "custom_hse_v2", "weather"] })).includes("custom_hse_v2"), true);
  assert.equal(keys(visibleSections(s, d, { hidden: ["weather"] })).includes("weather"), false);
  assert.equal(canHide(s.find((x) => x.key === "summary")), false);
  assert.equal(canHide(s.find((x) => x.key === "custom_hse_v2")), false);
  assert.equal(canHide(s.find((x) => x.key === "weather")), true);
});

test("soft-hiding never discards data: it is flagged for restore and the draft is untouched", () => {
  const s = makeSections({ weather: { existing_values: [{ morning: "Rain" }] } });
  const d = initialDraft(s);
  assert.equal(keys(visibleSections(s, d, { hidden: ["weather"] })).includes("weather"), false);
  assert.deepEqual(hiddenWithData(s, d, ["weather", "issues"]), ["weather"]);
  assert.equal(d.weather[0].morning, "Rain");
  assert.equal(pickerOptions(s, d, keys(visibleSections(s, d, { hidden: ["weather"] }))).find((o) => o.key === "weather").hasData, true);
});

test("the picker offers only what the user could use", () => {
  const s = makeSections({ equipment: { can_edit: false }, visitors: { can_edit: false, existing_values: [{ name: "NCA" }] } });
  const d = initialDraft(s);
  const shown = keys(visibleSections(s, d));
  assert.ok(shown.includes("visitors"));                                    // read-only but has data -> shown, not offered
  assert.deepEqual(pickerOptions(s, d, shown).map((o) => o.key), ["materials", "custom_hse_v2"]);   // read-only & empty equipment is not offered
});

test("section status: required fields make a table partial", () => {
  const [, act] = makeSections();
  assert.deepEqual(sectionStatus(act, []), { state: "empty", missing: [] });
  assert.deepEqual(sectionStatus(act, [{ _key: "a", name: null, code: "A-1" }]), { state: "partial", missing: ["Name"] });
  assert.equal(sectionStatus(act, [{ _key: "a", name: "Excavation" }, blankRow(act)]).state, "complete");   // blank rows ignored
});

test("no-work day needs a reason; configured section needs its required fields", () => {
  const s = makeSections({ custom_hse_v2: { fields: [{ key: "toolbox_talk", label: "Toolbox talk", type: "text", required: true }, { key: "ppe_ok", label: "PPE", type: "boolean", required: false }] } });
  assert.equal(sectionStatus(s[0], { day_state: "no_work", no_work_reason: null }).state, "partial");
  assert.equal(sectionStatus(s[0], { day_state: "no_work", no_work_reason: "weather" }).state, "complete");
  const hse = s.find((x) => x.key === "custom_hse_v2");
  assert.deepEqual(sectionStatus(hse, { ppe_ok: false }), { state: "partial", missing: ["Toolbox talk"] });   // false is an answer
  assert.equal(sectionStatus(hse, {}).state, "empty");
});

test("completion counts core sections and anything with data; no-work is 100% once the reason is set", () => {
  const s = makeSections();
  let d = initialDraft(s);
  assert.deepEqual(reportCompletion(s, d), { percent: 33, completed: 1, total: 3 });          // summary only
  d.activities = [{ _key: "a", name: "Excavation" }];
  d.manpower = [{ _key: "m", trade: "Mason", headcount: 4 }];
  assert.equal(reportCompletion(s, d).percent, 100);
  d.weather = [{ _key: "w", morning: "Rain" }, ];
  assert.equal(reportCompletion(s, d).total, 4);
  d.summary = { ...d.summary, day_state: "no_work", no_work_reason: null };
  assert.equal(reportCompletion(s, d).percent, 50);
  d.summary.no_work_reason = "public_holiday";
  assert.equal(reportCompletion(s, d).percent, 100);
});

test("derived values match the server rules", () => {
  assert.deepEqual(derive("manpower", { headcount: "4", hours_worked: 8 }), { man_hours: 32 });
  assert.deepEqual(derive("manpower", { headcount: 4, hours_worked: "" }), { man_hours: null });
  assert.deepEqual(derive("materials", { opening: 10, received: 5, used: 8 }), { remaining: 7 });
  assert.deepEqual(derive("materials", { opening: null, received: null, used: null }), { remaining: null });
  assert.deepEqual(derive("activities", { planned_qty: 100, completed_qty: 40 }), { progress_pct: 40 });
  assert.deepEqual(derive("activities", { planned_qty: 0, completed_qty: 4 }), { progress_pct: null });
});

test("initialDraft copies server values and gives every row a client key", () => {
  const s = makeSections({ activities: { existing_values: [{ id: 9, name: "Excavation" }, { id: 10, name: "Piling" }] } });
  const d = initialDraft(s);
  assert.equal(d.activities.length, 2);
  assert.notEqual(d.activities[0]._key, d.activities[1]._key);
  s[1].existing_values[0].name = "mutated";
  assert.equal(d.activities[0].name, "Excavation");     // draft is independent of the server payload
  assert.equal(hasData(s[0], d.summary), false);
});

import { mergeCopiedRows } from "../src/lib/sections.js";

test("copy previous day: appends only new rows, replaces blank placeholders, never mutates", () => {
  const [, , man] = makeSections();
  const existing = [{ _key: "a", contractor: "KVM", trade: "Mason", headcount: 4 }, { _key: "b", contractor: null, trade: null }];
  const copied = [{ contractor: "KVM", trade: "mason" }, { contractor: "KVM", trade: "Carpenter" }];
  const out = mergeCopiedRows(man, existing, copied);
  assert.equal(out.added, 1);
  assert.deepEqual(out.rows.map((r) => r.trade), ["Mason", "Carpenter"]);
  assert.equal(out.rows[1].headcount, null);              // only the copied fields are filled: no quantities
  assert.equal(existing.length, 2);
  assert.equal(mergeCopiedRows(man, [], []).added, 0);
});
