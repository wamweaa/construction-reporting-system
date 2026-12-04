// Declarative config for the project registers (issues, safety incidents, quality inspections/defects,
// stakeholders). One generic screen renders all of them, so they behave identically. Enums mirror the backend.
export const PRIORITIES = ["low", "medium", "high", "critical"];

const text = (key, label, extra = {}) => ({ key, label, type: "text", ...extra });
const area = (key, label, extra = {}) => ({ key, label, type: "textarea", ...extra });
const select = (key, label, options, extra = {}) => ({ key, label, type: "select", options, ...extra });
const date = (key, label, extra = {}) => ({ key, label, type: "date", ...extra });

export const REGISTERS = {
  issues: {
    path: "issues", title: "Issues", singular: "issue", intro: "Problems, delays and risks that need an owner.",
    editPermission: "report.edit", deletePermission: "project.edit", overdue: true, severityField: "priority",
    fields: [
      text("title", "Title", { required: true, list: true }), area("description", "Description"), text("category", "Category", { max: 60 }),
      select("priority", "Priority", PRIORITIES, { default: "medium", list: true, badge: true }),
      select("status", "Status", ["open", "in_progress", "resolved", "closed"], { default: "open", list: true, badge: true }),
      text("responsible", "Responsible", { list: true }), date("due_date", "Due date", { list: true }), text("location", "Location"),
    ],
    filters: ["status", "priority"],
  },
  "safety-incidents": {
    path: "safety-incidents", title: "Safety incidents", singular: "safety incident", intro: "Incidents, near misses and corrective actions.",
    editPermission: "report.edit", deletePermission: "project.edit", overdue: false, severityField: "severity",
    fields: [
      date("incident_date", "Date", { required: true, list: true }), text("title", "Title", { required: true, list: true }), area("description", "What happened"),
      select("category", "Category", ["near_miss", "first_aid", "lost_time", "property", "environmental", "ppe", "toolbox_talk", "other"], { list: true }),
      select("severity", "Severity", PRIORITIES, { default: "low", list: true, badge: true }),
      select("status", "Status", ["open", "investigating", "closed"], { default: "open", list: true, badge: true }), area("corrective_action", "Corrective action"),
    ],
    filters: ["status", "severity", "category"],
  },
  "quality-inspections": {
    path: "quality-inspections", title: "Inspections", singular: "inspection", intro: "Quality inspections and their results.",
    editPermission: "report.edit", deletePermission: "project.edit", overdue: false,
    fields: [
      date("inspection_date", "Date", { required: true, list: true }), text("title", "Title", { required: true, list: true }),
      select("result", "Result", ["pending", "pass", "fail"], { default: "pending", list: true, badge: true }), text("inspector", "Inspector", { list: true }), area("notes", "Notes"),
    ],
    filters: ["result"],
  },
  "quality-defects": {
    path: "quality-defects", title: "Defects", singular: "defect", intro: "Non-conformances and their corrective actions.",
    editPermission: "report.edit", deletePermission: "project.edit", overdue: true, severityField: "severity",
    fields: [
      area("description", "Description", { required: true, list: true }),
      select("severity", "Severity", PRIORITIES, { default: "medium", list: true, badge: true }),
      select("status", "Status", ["open", "corrective_action", "resolved"], { default: "open", list: true, badge: true }),
      text("responsible", "Responsible", { list: true }), date("due_date", "Due date", { list: true }),
      { key: "inspection_id", label: "Linked inspection", type: "link", linkTo: "quality-inspections" },
    ],
    filters: ["status", "severity"],
  },
  stakeholders: {
    path: "stakeholders", title: "Stakeholders", singular: "stakeholder", intro: "Clients, consultants and other parties on this project.",
    editPermission: "project.edit", deletePermission: "project.edit", overdue: false, noSummary: true,
    fields: [
      text("name", "Name", { required: true, list: true }), text("organisation", "Organisation", { list: true }), text("role", "Role", { list: true, max: 120 }),
      text("email", "Email", { list: true }), text("phone", "Phone", { max: 60 }),
    ],
    filters: [],
  },
};

export const BADGE_TONES = {
  low: "neutral", medium: "info", high: "warning", critical: "danger",
  open: "warning", in_progress: "info", resolved: "success", closed: "neutral", investigating: "info", corrective_action: "info",
  pass: "success", fail: "danger", pending: "neutral",
};

export const label = (v) => String(v ?? "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export function emptyForm(config) {
  return Object.fromEntries(config.fields.map((f) => [f.key, f.default ?? ""]));
}

export function rowToForm(config, row) {
  return Object.fromEntries(config.fields.map((f) => [f.key, row[f.key] ?? ""]));
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function validateForm(config, form) {
  const errors = {};
  for (const f of config.fields) {
    const v = String(form[f.key] ?? "").trim();
    if (f.required && !v) { errors[f.key] = "Required"; continue; }
    if (!v) continue;
    if (f.type === "select" && !f.options.includes(v)) errors[f.key] = "Choose one of the options";
    else if (f.type === "date" && !ISO.test(v)) errors[f.key] = "Enter a valid date";
    else if (f.max && v.length > f.max) errors[f.key] = `At most ${f.max} characters`;
  }
  return errors;
}

// create: empty fields are omitted so server defaults apply. update: cleared optional fields are sent as null.
export function toPayload(config, form, { update = false } = {}) {
  const out = {};
  for (const f of config.fields) {
    const v = String(form[f.key] ?? "").trim();
    if (f.type === "link") { if (v) out[f.key] = Number(v); else if (update) out[f.key] = null; continue; }
    if (v) out[f.key] = v;
    else if (update && !f.required) out[f.key] = null;
  }
  return out;
}

export function summaryCards(config, s) {
  if (!s) return [];
  const cards = [{ label: "Total", value: s.total }];
  const by = s.by_status || {};
  const open = (by.open || 0) + (by.in_progress || 0) + (by.investigating || 0) + (by.corrective_action || 0);
  if (config.path !== "quality-inspections") cards.push({ label: "Open", value: open });
  if (s.open_critical !== undefined) cards.push({ label: "Critical and open", value: s.open_critical, tone: s.open_critical > 0 ? "danger" : undefined });
  if (s.overdue !== undefined) cards.push({ label: "Overdue", value: s.overdue, tone: s.overdue > 0 ? "danger" : undefined });
  const resolved = (by.resolved || 0) + (by.closed || 0);
  if (resolved || config.path !== "quality-inspections") cards.push({ label: "Resolved", value: resolved });
  return cards;
}
