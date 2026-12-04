export const ITEM_STATUS = {
  complete: ["success", "Complete"], on_track: ["success", "On track"], ahead: ["info", "Ahead"], in_progress: ["info", "In progress"],
  behind: ["danger", "Behind"], not_started: ["neutral", "Not started"],
};

export const emptyItem = () => ({ code: "", name: "", location: "", unit: "", planned_qty: "", completed_qty: "", weight: "1", baseline_start: "", baseline_finish: "" });
export const itemToForm = (it) => ({ code: it.code ?? "", name: it.name ?? "", location: it.location ?? "", unit: it.unit ?? "", planned_qty: it.planned_qty ?? "",
  completed_qty: it.completed_qty ?? "", weight: it.weight ?? "1", baseline_start: it.baseline_start ?? "", baseline_finish: it.baseline_finish ?? "" });

const num = (v) => (String(v ?? "").trim() === "" ? null : Number(v));

export function validateItem(f) {
  const e = {};
  if (!f.name.trim()) e.name = "Required";
  for (const k of ["planned_qty", "completed_qty", "weight"]) {
    const n = num(f[k]);
    if (n !== null && (Number.isNaN(n) || n < 0)) e[k] = "Enter a number, 0 or more";
  }
  if (f.baseline_start && f.baseline_finish && f.baseline_finish < f.baseline_start) e.baseline_finish = "Must not be before the start";
  return e;
}

// update=true omits completed_qty unless it changed: linked items reject manual quantities.
export function itemPayload(f, { update = false, original = null } = {}) {
  const out = { name: f.name.trim(), code: f.code.trim() || null, location: f.location.trim() || null, unit: f.unit.trim() || null,
    planned_qty: num(f.planned_qty), weight: num(f.weight) ?? 1, baseline_start: f.baseline_start || null, baseline_finish: f.baseline_finish || null };
  const completed = num(f.completed_qty);
  if (!update || (original && completed !== (original.completed_qty ?? null))) out.completed_qty = completed;
  if (!update) for (const k of Object.keys(out)) if (out[k] === null) delete out[k];
  return out;
}

export const varianceText = (v) => (v === null || v === undefined ? "-" : `${v > 0 ? "+" : ""}${v}%`);
