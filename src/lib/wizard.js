// Guided project creation (Part 15.4): 5 steps, nothing optional is forced, and the create call is a plan of
// small API calls so a failed follow-up step never loses the project that was already created.
export const STEPS = ["Basics", "People", "Dates and reporting", "Approval and sections", "Review"];
export const DAYS = [[0, "Mon"], [1, "Tue"], [2, "Wed"], [3, "Thu"], [4, "Fri"], [5, "Sat"], [6, "Sun"]];
export const POLICIES = [
  ["manager_approves", "A manager approves", "One manager approval locks a report. Simple and fast."],
  ["admin_only", "An administrator approves", "Only administrators can approve."],
  ["both_required", "A manager and an administrator both approve", "Two different people must approve every report."],
];

export const emptyWizard = () => ({
  name: "", reference: "", client: "", location: "", members: [], start_date: "", planned_completion: "",
  week_start_day: 0, working_days: [0, 1, 2, 3, 4], timezone: "Africa/Nairobi", approval_policy: "manager_approves", templates: [],
});

export function validateStep(step, d) {
  const e = {};
  if (step === 0) {
    if (!d.name.trim()) e.name = "Required";
    if (!d.reference.trim()) e.reference = "Required";
    else if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(d.reference.trim())) e.reference = "Letters, digits, dot, dash or underscore";
  }
  if (step === 2) {
    if (d.working_days.length === 0) e.working_days = "Choose at least one working day";
    if (d.start_date && d.planned_completion && d.planned_completion < d.start_date) e.planned_completion = "Must not be before the start date";
  }
  return e;
}

export const stepsValid = (d) => [0, 2].every((s) => Object.keys(validateStep(s, d)).length === 0);

// The ordered API calls to make after validation. Only calls with something to do are included.
export function buildPlan(d, { canAdmin = false } = {}) {
  const plan = [{ id: "create", label: "Create the project" }];
  const defaults = emptyWizard();
  if (d.planned_completion || d.approval_policy !== defaults.approval_policy) plan.push({ id: "settings", label: "Approval policy and completion date" });
  const profileChanged = d.week_start_day !== defaults.week_start_day || d.timezone !== defaults.timezone || JSON.stringify([...d.working_days].sort()) !== JSON.stringify(defaults.working_days);
  if (profileChanged) plan.push({ id: "profile", label: "Working days and reporting week" });
  for (const uid of d.members) plan.push({ id: `member:${uid}`, label: "Add team member", userId: uid });
  if (canAdmin && d.templates.length) plan.push({ id: "sections", label: "Enable reporting sections" });
  return plan;
}

export const createBody = (d) => ({
  name: d.name.trim(), reference: d.reference.trim(), ...(d.client.trim() ? { client: d.client.trim() } : {}),
  ...(d.location.trim() ? { location: d.location.trim() } : {}), ...(d.start_date ? { start_date: d.start_date } : {}),
});
