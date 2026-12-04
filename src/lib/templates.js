// Section-template builder rules (mirror the backend so mistakes show before saving).
export const FIELD_TYPES = [
  ["text", "Short text"], ["long_text", "Long text"], ["number", "Number"], ["decimal", "Decimal"], ["integer", "Whole number"],
  ["date", "Date"], ["time", "Time"], ["dropdown", "Dropdown"], ["multi_select", "Multi-select"], ["checkbox", "Checkbox"],
  ["boolean", "Yes / No"], ["repeatable_rows", "Repeatable rows"], ["file_ref", "File reference"],
];
export const DISPLAY_TYPES = [["form", "Form"], ["table", "Table"], ["checklist", "Checklist"]];
export const APPEAR_ON = [["daily", "Daily reports"], ["weekly", "Weekly report"], ["both", "Daily and weekly"]];
export const AGGREGATION_MODES = ["none", "sum", "average", "min", "max", "count", "list", "concat", "latest", "first", "checklist_all", "custom"];
export const BUILTIN_KEYS = ["activities", "manpower", "weather", "issues", "materials", "equipment", "visitors", "safety", "quality"];
export const RESERVED = ["summary", ...BUILTIN_KEYS];
export const KEY_RE = /^[a-z][a-z0-9_]{1,59}$/;
const OPTION_TYPES = new Set(["dropdown", "multi_select"]);

export function slugify(label) {
  let s = String(label || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60);
  if (s && !/^[a-z]/.test(s)) s = `f_${s}`;
  return s;
}

export const blankField = () => ({ key: "", label: "", type: "text", required: false, optionsText: "", keyTouched: false });
export const blankTemplate = () => ({
  id: null, key: "", keyTouched: false, title: "", description: "", display_type: "form", appear_on: "daily", aggregation_mode: "none",
  covers_builtin_key: "", status: "draft", version: null, fields: [blankField()],
});

export const parseOptions = (text) => String(text || "").split("\n").map((o) => o.trim()).filter(Boolean);

export function fromServer(t) {
  return {
    id: t.id, key: t.key, keyTouched: true, title: t.title, description: t.description || "", display_type: t.display_type, appear_on: t.appear_on,
    aggregation_mode: t.aggregation_mode, covers_builtin_key: t.covers_builtin_key || "", status: t.status, version: t.version,
    fields: (t.fields || []).map((f) => ({ key: f.key, label: f.label, type: f.type, required: !!f.required, optionsText: (f.options || []).join("\n"), keyTouched: true })),
  };
}

export function validateTemplate(t) {
  const errors = { fields: {} };
  if (!t.title.trim()) errors.title = "Required";
  if (!t.id) {
    if (!KEY_RE.test(t.key)) errors.key = "Lowercase letters, digits and underscores, starting with a letter";
    else if (RESERVED.includes(t.key)) errors.key = "That name is used by a built-in section";
  }
  const seen = new Set();
  t.fields.forEach((f, i) => {
    const e = {};
    if (!f.label.trim()) e.label = "Required";
    if (!KEY_RE.test(f.key)) e.key = "Lowercase letters, digits and underscores";
    else if (seen.has(f.key)) e.key = "Duplicate key";
    seen.add(f.key);
    if (OPTION_TYPES.has(f.type) && parseOptions(f.optionsText).length === 0) e.options = "Add at least one option";
    if (Object.keys(e).length) errors.fields[i] = e;
  });
  const ok = !errors.title && !errors.key && Object.keys(errors.fields).length === 0;
  return { ok, errors };
}

export function toPayload(t) {
  const body = {
    title: t.title.trim(), description: t.description.trim() || null, display_type: t.display_type, appear_on: t.appear_on,
    aggregation_mode: t.aggregation_mode, covers_builtin_key: t.covers_builtin_key || null,
    fields: t.fields.map((f) => ({ key: f.key, label: f.label.trim(), type: f.type, required: !!f.required, ...(OPTION_TYPES.has(f.type) ? { options: parseOptions(f.optionsText) } : {}) })),
  };
  if (!t.id) body.key = t.key;
  return body;
}

export function moveField(fields, index, dir) {
  const j = index + dir;
  if (j < 0 || j >= fields.length) return fields;
  const next = [...fields];
  [next[index], next[j]] = [next[j], next[index]];
  return next;
}

// What the editor will show: used for the builder's live preview (same shape the section loader returns).
export function previewSection(t) {
  return {
    key: t.key || "preview", source: "configured", title: t.title || "Untitled section", display_type: t.display_type,
    fields: t.fields.filter((f) => f.key).map((f, i) => ({ key: f.key, label: f.label || f.key, type: f.type, required: f.required, options: parseOptions(f.optionsText), order: i })),
  };
}
