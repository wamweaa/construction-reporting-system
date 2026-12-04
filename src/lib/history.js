const AREAS = { workflow: "Workflow", report: "Report", project: "Project", attachment: "Photo", document: "Document", section_template: "Template", user: "User", ppr: "Progress report", progress: "Progress", progress_item: "Programme item", next_week_plan: "Next week plan" };

// "workflow.approve_partial" -> "Workflow: approve partial"
export function humanizeAction(action) {
  const [area, ...rest] = String(action || "").split(".");
  const what = rest.join(" ").replace(/_/g, " ");
  return `${AREAS[area] || area.replace(/_/g, " ")}${what ? `: ${what}` : ""}`;
}

export const ACTION_FILTERS = [["", "All activity"], ["workflow.", "Workflow (submit, review, approve)"], ["report.", "Report edits"], ["project.", "Project and settings changes"],
  ["document.", "Documents"], ["attachment.", "Photos"], ["ppr.", "Progress reports"], ["section_template.", "Section templates"], ["user.", "Users"]];

export function parseJson(text) {
  if (!text) return null;
  try { return JSON.parse(text); } catch { return null; }
}

// Only the keys that actually changed, for the expandable "what changed" view.
export function changedKeys(oldV, newV) {
  const o = oldV && typeof oldV === "object" ? oldV : {}, n = newV && typeof newV === "object" ? newV : {};
  return [...new Set([...Object.keys(o), ...Object.keys(n)])].filter((k) => JSON.stringify(o[k]) !== JSON.stringify(n[k]))
    .map((k) => ({ key: k, before: o[k], after: n[k] }));
}
