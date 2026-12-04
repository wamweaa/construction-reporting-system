// Progressive disclosure + completion for the unified section list returned by the backend loader.
// Draft shapes (same as the API's existing_values):
//   summary            -> {report_title, executive_summary, day_state, no_work_reason}
//   builtin table/form -> array of row objects (each row also carries a client-only `_key`)
//   configured         -> {fieldKey: value}

export const ESSENTIAL_KEYS = ["summary", "activities", "manpower", "weather", "issues"];
export const CORE_WORKING_KEYS = ["summary", "activities", "manpower"]; // what a normal working day must have

export const isEmptyValue = (v) =>
  v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0);

export const isSummary = (s) => s.source === "builtin" && s.key === "summary";
export const isTable = (s) => s.source === "builtin" && s.display_type === "table";
export const isBuiltinForm = (s) => s.source === "builtin" && s.display_type === "form" && !isSummary(s);
export const inputFields = (s) => (s.fields || []).filter((f) => !f.computed);

export function isRowBlank(section, row) {
  return inputFields(section).every((f) => isEmptyValue(row?.[f.key]));
}

export function hasData(section, value) {
  if (isSummary(section)) {
    return !isEmptyValue(value?.report_title) || !isEmptyValue(value?.executive_summary) || value?.day_state === "no_work";
  }
  if (section.source === "builtin") return Array.isArray(value) && value.some((r) => !isRowBlank(section, r));
  return !!value && Object.values(value).some((v) => !isEmptyValue(v));
}

// ---- draft construction
let seq = 0;
export const newRowKey = () => `r${++seq}`;

export function blankRow(section) {
  const row = { _key: newRowKey() };
  for (const f of inputFields(section)) row[f.key] = null;
  return row;
}

export function initialDraft(sections) {
  const draft = {};
  for (const s of sections) {
    const v = s.existing_values;
    if (isSummary(s)) draft[s.key] = { ...(v || {}) };
    else if (s.source === "builtin") draft[s.key] = (v || []).map((r) => ({ ...r, _key: newRowKey() }));
    else draft[s.key] = { ...(v || {}) };
  }
  return draft;
}

// Values the server computes; shown live so the user sees them before saving.
const round = (n) => Math.round(n * 100) / 100;
const num = (v) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Number(v));

export function derive(sectionKey, row) {
  if (sectionKey === "manpower") {
    const h = num(row.headcount), w = num(row.hours_worked);
    return { man_hours: h === null || w === null ? null : round(h * w) };
  }
  if (sectionKey === "materials") {
    const o = num(row.opening), r = num(row.received), u = num(row.used);
    if (o === null && r === null && u === null) return { remaining: null };
    return { remaining: round((o || 0) + (r || 0) - (u || 0)) };
  }
  if (sectionKey === "activities") {
    const p = num(row.planned_qty), c = num(row.completed_qty);
    return { progress_pct: p === null || c === null || p <= 0 ? null : round((c / p) * 100) };
  }
  return {};
}

// ---- status / completion
export function sectionStatus(section, value) {
  if (isSummary(section)) {
    const missing = value?.day_state === "no_work" && isEmptyValue(value?.no_work_reason) ? ["No-work reason"] : [];
    return { state: missing.length ? "partial" : "complete", missing };
  }
  if (isTable(section)) {
    const rows = (value || []).filter((r) => !isRowBlank(section, r));
    if (!rows.length) return { state: "empty", missing: section.required ? ["At least one row"] : [] };
    const missing = new Set();
    for (const r of rows) for (const f of inputFields(section)) if (f.required && isEmptyValue(r[f.key])) missing.add(f.label);
    return missing.size ? { state: "partial", missing: [...missing] } : { state: "complete", missing: [] };
  }
  if (isBuiltinForm(section)) {
    return hasData(section, value) ? { state: "complete", missing: [] } : { state: "empty", missing: section.required ? ["This section is required"] : [] };
  }
  const filled = hasData(section, value);
  if (!filled) return { state: "empty", missing: section.required ? ["This section is required"] : [] };
  const missing = (section.fields || []).filter((f) => f.required && isEmptyValue(value?.[f.key])).map((f) => f.label);
  return missing.length ? { state: "partial", missing } : { state: "complete", missing: [] };
}

export function reportCompletion(sections, draft) {
  const summary = sections.find(isSummary);
  if (draft.summary?.day_state === "no_work" && summary) {
    const ok = sectionStatus(summary, draft.summary).state === "complete";
    return { percent: ok ? 100 : 50, completed: ok ? 1 : 0, total: 1 };
  }
  const applicable = sections.filter((s) => CORE_WORKING_KEYS.includes(s.key) || s.required || hasData(s, draft[s.key]));
  const done = applicable.filter((s) => sectionStatus(s, draft[s.key]).state === "complete").length;
  return { percent: applicable.length ? Math.round((done / applicable.length) * 100) : 0, completed: done, total: applicable.length };
}

// ---- progressive disclosure
const byOrder = (a, b) => a.order - b.order || a.key.localeCompare(b.key);

export const canHide = (s) => !s.required && !isSummary(s);

export function visibleSections(sections, draft, { opened = [], hidden = [] } = {}) {
  const open = new Set(opened), hide = new Set(hidden);
  return sections
    .filter((s) => {
      if (isSummary(s) || s.required) return true;
      if (hide.has(s.key)) return false; // soft-hide: the data stays in the draft and is still saved
      return ESSENTIAL_KEYS.includes(s.key) || open.has(s.key) || hasData(s, draft[s.key]);
    })
    .sort(byOrder);
}

export function pickerOptions(sections, draft, visibleKeys) {
  const shown = new Set(visibleKeys);
  return sections
    .filter((s) => !shown.has(s.key) && (s.can_edit || hasData(s, draft[s.key])))
    .sort(byOrder)
    .map((s) => ({ key: s.key, title: s.title, hasData: hasData(s, draft[s.key]), required: !!s.required }));
}

export function hiddenWithData(sections, draft, hidden = []) {
  const hide = new Set(hidden);
  return sections.filter((s) => hide.has(s.key) && hasData(s, draft[s.key])).map((s) => s.key);
}

// "Copy previous day": copied rows are only a template. Rows already present (same copied fields) are skipped,
// blank placeholder rows are replaced, and nothing is saved until the user saves explicitly.
export function mergeCopiedRows(section, existingRows, copied) {
  const kept = (existingRows || []).filter((r) => !isRowBlank(section, r));
  const fields = Object.keys(copied[0] || {});
  const sig = (r) => fields.map((f) => String(r[f] ?? "").trim().toLowerCase()).join("|");
  const have = new Set(kept.map(sig));
  const added = [];
  for (const c of copied) {
    if (have.has(sig(c))) continue;
    have.add(sig(c));
    added.push({ ...blankRow(section), ...c });
  }
  return { rows: [...kept, ...added], added: added.length };
}
