// Client-side checks that mirror the server's rules so people see problems as they type. The server
// stays the authority: it re-validates everything and its field errors are shown too.
import { inputFields, isBuiltinForm, isEmptyValue, isRowBlank, isSummary, isTable, derive, hasData, sectionStatus } from "./sections.js";
import { formatShort } from "./format.js";

const NUMERIC = new Set(["num", "int", "number", "decimal", "integer"]);
const INTEGER = new Set(["int", "integer"]);

function numberProblem(type, v) {
  if (isEmptyValue(v) || !NUMERIC.has(type)) return null;
  const n = Number(v);
  if (typeof v === "boolean" || Number.isNaN(n)) return "Enter a number";
  if (n < 0 && type !== "decimal" && type !== "number") return "Must not be negative";
  if (n < 0) return "Must not be negative";
  if (INTEGER.has(type) && !Number.isInteger(n)) return "Enter a whole number";
  return null;
}

export function validateDraft(sections, draft) {
  const blocking = [], warnings = [];
  const block = (sectionKey, message, extra = {}) => blocking.push({ sectionKey, message, ...extra });
  const warn = (sectionKey, message, extra = {}) => warnings.push({ sectionKey, message, ...extra });
  const dayState = draft.summary?.day_state;

  for (const s of sections) {
    const value = draft[s.key];
    if (isSummary(s)) {
      if (dayState === "no_work" && isEmptyValue(value?.no_work_reason)) block("summary", "Choose a reason for the no-work day", { field: "no_work_reason" });
      continue;
    }
    if (dayState === "no_work") continue; // a no-work day carries no activity data
    if (isTable(s)) {
      (value || []).forEach((row, i) => {
        if (isRowBlank(s, row)) return;
        for (const f of inputFields(s)) {
          if (f.required && isEmptyValue(row[f.key])) block(s.key, `${f.label} is required`, { row: i, field: f.key });
          const p = numberProblem(f.type, row[f.key]);
          if (p) block(s.key, `${f.label}: ${p}`, { row: i, field: f.key });
        }
        if (s.key === "materials" && (derive("materials", row).remaining ?? 0) < 0) {
          block(s.key, "Used is more than opening balance plus received", { row: i, field: "used" });
        }
        if (s.key === "manpower" && Number(row.hours_worked) > 24) warn(s.key, "More than 24 hours in one day", { row: i, field: "hours_worked" });
        if (s.key === "activities") {
          const p = derive("activities", row).progress_pct;
          if (p !== null && p > 100) warn(s.key, "Completed is more than planned", { row: i, field: "completed_qty" });
        }
      });
    } else if (s.source === "configured") {
      const filled = hasData(s, value);
      for (const f of s.fields || []) {
        if (filled && f.required && isEmptyValue(value?.[f.key])) block(s.key, `${f.label} is required`, { field: f.key });
        const p = numberProblem(f.type, value?.[f.key]);
        if (p) block(s.key, `${f.label}: ${p}`, { field: f.key });
      }
      if (!filled && s.required) block(s.key, `${s.title} is required before submitting`);
    } else if (isBuiltinForm(s) && sectionStatus(s, value).state === "empty") {
      warn(s.key, `${s.title} not recorded`);
    }
  }
  if (dayState !== "no_work") {
    if (!hasData(sections.find((s) => s.key === "activities") || {}, draft.activities)) warn("activities", "No activities recorded for a working day");
    if (!hasData(sections.find((s) => s.key === "manpower") || {}, draft.manpower)) warn("manpower", "No manpower recorded for a working day");
  }
  return { blocking, warnings };
}

/** Week-level checks for the workspace validation panel. */
export function validateWeek(cards, weekly) {
  const blocking = [], warnings = [];
  for (const c of cards) {
    if (c.state === "missing" && c.expected && !c.isFuture) warnings.push({ message: `${c.label} has no report`, date: c.date });
    else if (c.reportId && c.state !== "approved") blocking.push({ message: `${c.label} is not approved yet (${c.status.replace(/_/g, " ")})`, date: c.date, reportId: c.reportId, forApproval: true });
  }
  if (weekly?.weekly_stale) warnings.push({ message: "Weekly totals are out of date - regenerate them" });
  return { blocking, warnings };
}

export { formatShort };

/** Group blocking issues by section so each section can show them next to the right field. */
export function issuesBySection(result) {
  const out = {};
  for (const b of result?.blocking || []) {
    const s = (out[b.sectionKey] ||= { rows: {}, fields: {}, general: [] });
    if (b.row !== undefined && b.field) (s.rows[b.row] ||= {})[b.field] = b.message;
    else if (b.field) s.fields[b.field] = b.message;
    else s.general.push(b.message);
  }
  return out;
}

/** Server errors win over client ones for the same field. */
export function mergeIssues(client = { rows: {}, fields: {}, general: [] }, server = { rows: {}, fields: {}, general: [] }) {
  const rows = {};
  for (const i of new Set([...Object.keys(client.rows || {}), ...Object.keys(server.rows || {})])) {
    rows[i] = { ...(client.rows?.[i] || {}), ...(server.rows?.[i] || {}) };
  }
  return { rows, fields: { ...(client.fields || {}), ...(server.fields || {}) }, general: [...(server.general || []), ...(client.general || [])] };
}
