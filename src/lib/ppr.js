import { can } from "./permissions.js";

export const PPR_PARTS = [
  ["Project overview", ["project_info", "executive_summary"]],
  ["Construction performance", ["progress_overview", "progress_by_activity", "manpower", "materials", "equipment"]],
  ["Project controls", ["quality", "safety", "issues"]],
  ["Programme evidence", ["programme", "photos", "coverage"]],
  ["Management approval", ["recommendations", "signoff"]],
];

export const PPR_TEXT_FIELDS = [
  ["executive_summary", "Executive summary"], ["recommendations", "Recommendations"], ["next_steps", "Next steps"],
];

export const PPR_STATUS = {
  draft: { label: "Draft", tone: "neutral" }, submitted: { label: "Submitted", tone: "info" },
  corrections_required: { label: "Corrections required", tone: "warning" }, approved: { label: "Approved", tone: "success" },
};

export const isEditable = (ppr) => ppr.status === "draft" || ppr.status === "corrections_required";

// Mirrors the backend rules; the server remains the authority and re-checks every action.
export function pprActions(ppr, user, policy = "manager_approves") {
  const out = [];
  if (isEditable(ppr) && can(user, "report.edit")) out.push("generate");
  if (isEditable(ppr) && ppr.generated_at && can(user, "report.submit")) out.push("submit");
  if (ppr.status === "submitted" && can(user, "report.review")) out.push("return");
  if (ppr.status === "submitted" && can(user, "report.approve") && (policy === "manager_approves" || (user.roles || []).includes("admin"))) out.push("approve");
  if (ppr.status === "draft" && can(user, "report.edit")) out.push("delete");
  return out;
}

export const PPR_ACTION_LABELS = {
  generate: "Generate / refresh from approved reports", submit: "Submit for approval", return: "Request corrections", approve: "Approve", delete: "Delete draft",
};
