import test from "node:test";
import assert from "node:assert/strict";
import { ApiError, groupErrors, normalizeError, parseFieldKey } from "../src/lib/errors.js";
import { ACTION_META, can, isStakeholderOnly, mainNav, projectNav } from "../src/lib/permissions.js";
import { addDays, formatDate, formatNumber, formatShort, todayISO } from "../src/lib/format.js";
import { adjacentWeekStart, buildDayCards, cardState, overallWeekState, weekSummary } from "../src/lib/dayCards.js";
import { loadMemory, saveMemory } from "../src/lib/sectionMemory.js";
import { COVERAGE } from "./fixtures.js";

test("errors: network, server message + field errors, fallbacks", () => {
  const net = normalizeError(new Error("Network Error"));
  assert.equal(net.network, true);
  const e = normalizeError({ response: { status: 422, data: { success: false, message: "Invalid rows", errors: { "manpower[0].trade": "Required" } } } });
  assert.equal(e.message, "Invalid rows");
  assert.equal(e.isValidation, true);
  assert.deepEqual(e.errors, { "manpower[0].trade": "Required" });
  assert.equal(normalizeError({ response: { status: 409, data: "<html>" } }).message.includes("changed by someone else"), true);
  assert.equal(normalizeError({ response: { status: 502, data: null } }).message, "The server had a problem. Please try again.");
  const same = new ApiError({ status: 403 });
  assert.equal(normalizeError(same), same);
});

test("errors: field keys map back to sections, rows and fields", () => {
  assert.deepEqual(parseFieldKey("manpower[0].headcount"), { section: "manpower", row: 0, field: "headcount" });
  assert.deepEqual(parseFieldKey("custom_hse_v2.severity"), { section: "custom_hse_v2", row: null, field: "severity" });
  assert.deepEqual(parseFieldKey("activities.progress_item_id"), { section: "activities", row: null, field: "progress_item_id" });
  assert.equal(parseFieldKey("not a key!"), null);
  const g = groupErrors({ "manpower[1].trade": "Required", "manpower[1].headcount": "Too big", "day_state": "Bad", "sections[2].key": "Required", "weird key": "x" });
  assert.deepEqual(g.bySection.manpower.rows, { 1: { trade: "Required", headcount: "Too big" } });
  assert.deepEqual(g.bySection.day_state.general, ["Bad"]);
  assert.deepEqual(g.unmapped.map((u) => u.key), ["sections[2].key", "weird key"]);
});

test("permissions and role-aware navigation", () => {
  const admin = { roles: ["admin"], permissions: [] };
  const site = { roles: ["site_team"], permissions: ["project.view", "dashboard.view", "report.edit"] };
  const stake = { roles: ["stakeholder"], permissions: ["project.view"] };
  assert.equal(can(admin, "anything"), true);
  assert.equal(can(site, "report.edit"), true);
  assert.equal(can(site, "report.approve"), false);
  assert.equal(can(null, "x"), false);
  assert.deepEqual(mainNav(site).map((n) => n.label), ["Dashboard", "Projects"]);
  assert.deepEqual(mainNav(stake).map((n) => n.label), ["Projects"]);          // no dashboard.view -> no Dashboard entry
  assert.equal(isStakeholderOnly(stake), true);
  assert.equal(isStakeholderOnly({ roles: ["stakeholder", "manager"] }), false);
  assert.equal(projectNav(4, site)[0].to, "/projects/4");
  assert.equal(ACTION_META.return.needsReason && ACTION_META.reopen.needsReason && !ACTION_META.approve.needsReason, true);
});

test("dates are stable across timezones and month boundaries", () => {
  assert.equal(formatDate("2026-11-25"), "Wed 25 Nov 2026");
  assert.equal(formatShort("2026-01-01"), "Thu 1 Jan");
  assert.equal(addDays("2026-11-29", 3), "2026-12-02");
  assert.equal(addDays("2026-03-02", -7), "2026-02-23");
  assert.equal(todayISO(new Date(2026, 10, 5, 23, 59)), "2026-11-05");          // local date, not UTC
  assert.equal(formatNumber(1234.5678), "1,234.57");
  assert.equal(formatNumber(null), "-");
  assert.equal(formatDate("garbage"), "-");
});

test("day cards: missing is never no-work; future days cannot be created; week state", () => {
  const cards = buildDayCards(COVERAGE, "2026-11-25");
  assert.deepEqual(cards.map((c) => c.state), ["missing", "approved", "draft", "no_work", "missing"]);
  assert.deepEqual(cards.map((c) => c.canCreate), [true, false, false, false, false]);   // Fri is in the future
  assert.equal(cards[2].isToday, true);
  assert.equal(cardState({ report_id: 5, status: "approved", day_state: "no_work" }), "approved");   // approved no-work stays approved
  const sum = weekSummary(COVERAGE, cards);
  assert.deepEqual([sum.reported, sum.expected, sum.missing, sum.approved, sum.text], [3, 5, 2, 1, "3 of 5 days reported"]);
  assert.equal(overallWeekState(sum, cards), "in_progress");
  assert.equal(overallWeekState(sum, buildDayCards({ days: [] }, "x")), "not_started");
  const done = buildDayCards({ days: [{ date: "2026-11-23", report_id: 1, status: "approved", day_state: "working", expected: true }] }, "2026-11-27");
  assert.equal(overallWeekState({ expected: 1, missing: 0 }, done), "complete");
  assert.equal(adjacentWeekStart({ week_start: "2026-11-23" }, 1), "2026-11-30");
  assert.equal(adjacentWeekStart({ week_start: "2026-11-23" }, -1), "2026-11-16");
});

test("day card completion uses the core sections and never counts a missing day", () => {
  const cards = buildDayCards({ days: [
    { date: "2026-11-23", report_id: null, day_state: "not_submitted", expected: true },
    { date: "2026-11-24", report_id: 1, status: "draft", day_state: "working", has_activities: true, has_manpower: false, updated_at: "2026-11-24T09:00:00" },
    { date: "2026-11-25", report_id: 2, status: "draft", day_state: "working", has_activities: true, has_manpower: true },
    { date: "2026-11-26", report_id: 3, status: "submitted", day_state: "no_work", no_work_reason: "weather" },
  ] }, "2026-11-27");
  assert.deepEqual(cards.map((c) => c.completion), [0, 67, 100, 100]);
  assert.equal(cards[1].updatedAt, "2026-11-24T09:00:00");
});

test("section memory survives corrupt or unavailable storage", () => {
  const store = {};
  const fake = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  assert.deepEqual(loadMemory(1, fake), { opened: [], hidden: [] });
  saveMemory(1, { opened: ["materials"], hidden: ["weather"] }, fake);
  assert.deepEqual(loadMemory(1, fake), { opened: ["materials"], hidden: ["weather"] });
  assert.deepEqual(loadMemory(2, fake), { opened: [], hidden: [] });                      // per project
  store["crs.sections.3"] = "{not json";
  assert.deepEqual(loadMemory(3, fake), { opened: [], hidden: [] });
  const throwing = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("quota"); } };
  assert.deepEqual(loadMemory(1, throwing), { opened: [], hidden: [] });
  assert.doesNotThrow(() => saveMemory(1, { opened: [], hidden: [] }, throwing));
});
