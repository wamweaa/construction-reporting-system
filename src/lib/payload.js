// Turns the editor draft into the smallest PATCH payload the atomic save endpoint needs.
import { inputFields, isSummary, newRowKey } from "./sections.js";

const NUMERIC = new Set(["num", "int", "number", "decimal", "integer"]);

function coerce(type, v) {
  if (v === undefined || v === null) return null;
  if (Array.isArray(v)) return v.length ? v : null;
  if (typeof v === "string") {
    const t = v.trim();
    if (t === "") return null;
    if (NUMERIC.has(type)) {
      const n = Number(t);
      return Number.isNaN(n) ? t : n; // leave junk as text so the server reports it against the field
    }
    return t;
  }
  return v;
}

export function normalizeRows(section, rows) {
  const fields = inputFields(section);
  return (rows || [])
    .map((r) => Object.fromEntries(fields.map((f) => [f.key, coerce(f.type, r?.[f.key])])))
    .filter((r) => Object.values(r).some((v) => v !== null));
}

export function normalizeValues(section, values) {
  const out = {};
  for (const f of section.fields || []) {
    const v = coerce(f.type, values?.[f.key]);
    if (v !== null) out[f.key] = v;
  }
  return out;
}

export function normalizeSummary(v) {
  const t = (x) => coerce("text", x);
  return { report_title: t(v?.report_title), executive_summary: t(v?.executive_summary), day_state: v?.day_state ?? null, no_work_reason: t(v?.no_work_reason) };
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function headerEntries(nd, no) {
  const out = [];
  if (nd.report_title !== no.report_title) out.push({ key: "report_title", source: "header", value: nd.report_title });
  if (nd.executive_summary !== no.executive_summary) out.push({ key: "executive_summary", source: "header", value: nd.executive_summary });
  if (nd.day_state !== no.day_state || nd.no_work_reason !== no.no_work_reason) {
    out.push({ key: "day_state", source: "header", value: nd.day_state });
    // switching back to "working" omits the reason: the server clears it
    if (nd.day_state === "no_work") out.push({ key: "no_work_reason", source: "header", value: nd.no_work_reason });
  }
  return out;
}

function valueDiff(nd, no) {
  const diff = {};
  for (const k of new Set([...Object.keys(nd), ...Object.keys(no)])) {
    if (!same(nd[k] ?? null, no[k] ?? null)) diff[k] = nd[k] ?? null; // null clears a stored value
  }
  return Object.keys(diff).length ? diff : null;
}

/** @returns {null | {sections: object[], version?: number}}  null = nothing changed */
export function buildSavePayload({ sections, draft, original, version }) {
  const entries = [];
  for (const s of sections) {
    if (!s.can_edit) continue;
    const d = draft[s.key], o = original[s.key];
    if (isSummary(s)) {
      entries.push(...headerEntries(normalizeSummary(d), normalizeSummary(o)));
    } else if (s.source === "builtin") {
      const nd = normalizeRows(s, d), no = normalizeRows(s, o);
      if (!same(nd, no)) entries.push({ key: s.key, source: "builtin", rows: nd });
    } else {
      const diff = valueDiff(normalizeValues(s, d), normalizeValues(s, o));
      if (diff) entries.push({ key: s.key, source: "configured", week_section_id: s.week_section_id, values: diff });
    }
  }
  if (!entries.length) return null;
  const payload = { sections: entries };
  if (version !== undefined && version !== null) payload.version = version;
  return payload;
}

export const isDirty = (args) => buildSavePayload(args) !== null;

/** Weekly editor: executive summary + weekly-only configured sections. null = nothing changed. */
export function buildWeeklyPayload({ sections, draft, original, summary, originalSummary, version }) {
  const out = [];
  for (const s of sections) {
    if (!s.can_edit) continue;
    const diff = valueDiff(normalizeValues(s, draft[s.key]), normalizeValues(s, original[s.key]));
    if (diff) out.push({ key: s.key, values: diff });
  }
  const payload = {};
  const nextSummary = coerce("text", summary), prevSummary = coerce("text", originalSummary);
  if (nextSummary !== prevSummary) payload.executive_summary = nextSummary;
  if (out.length) payload.sections = out;
  if (!out.length && !("executive_summary" in payload)) return null;
  if (version !== undefined && version !== null) payload.version = version;
  return payload;
}

/** Inverse of buildSavePayload: lay a saved payload back over a fresh draft (used to restore device-stored edits). */
export function applyPayloadToDraft(sections, draft, payload) {
  const next = { ...draft };
  for (const e of payload.sections || []) {
    if (e.source === "header") {
      const cur = { ...(next.summary || {}) };
      if (e.key === "day_state") { cur.day_state = e.value; if (e.value !== "no_work") cur.no_work_reason = null; }
      else cur[e.key] = e.value;
      next.summary = cur;
    } else if (e.source === "builtin") {
      if (sections.some((s) => s.key === e.key)) next[e.key] = (e.rows || []).map((r) => ({ ...r, _key: newRowKey() }));
    } else if (e.source === "configured") {
      const vals = { ...(next[e.key] || {}) };
      for (const [k, v] of Object.entries(e.values || {})) { if (v === null) delete vals[k]; else vals[k] = v; }
      if (sections.some((s) => s.key === e.key)) next[e.key] = vals;
    }
  }
  return next;
}
