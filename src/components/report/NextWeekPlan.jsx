import { useState } from "react";
import toast from "react-hot-toast";
import Button from "../ui/Button.jsx";
import Icon from "../ui/Icon.jsx";
import { TextField } from "../ui/Field.jsx";
import { nextWeekPlan } from "../../api/endpoints.js";
import { useInvalidateReport } from "../../api/hooks.js";
import { normalizeError } from "../../lib/errors.js";
import { formatShort } from "../../lib/format.js";

export default function NextWeekPlan({ weeklyId, plan, adherence, editable }) {
  const invalidate = useInvalidateReport();
  const [form, setForm] = useState({ name: "", code: "", planned_start: "", planned_end: "" });
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});

  async function add(e) {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      await nextWeekPlan.add(weeklyId, Object.fromEntries(Object.entries(form).filter(([, v]) => v !== "")));
      setForm({ name: "", code: "", planned_start: "", planned_end: "" });
      invalidate(weeklyId, weeklyId);
    } catch (err) {
      const n = normalizeError(err);
      setErrors(n.errors || {});
      toast.error(n.message);
    } finally { setBusy(false); }
  }
  async function remove(id) {
    try { await nextWeekPlan.remove(weeklyId, id); invalidate(weeklyId, weeklyId); } catch (err) { toast.error(normalizeError(err).message); }
  }

  return (
    <div className="space-y-4">
      {adherence?.available && (
        <p className="rounded-md bg-blue-50 px-3 py-2 text-[13px] text-info">
          Last week's plan: {adherence.adherence_pct}% delivered ({adherence.items.filter((i) => i.delivered).length} of {adherence.items.length} planned activities, from approved reports).
        </p>
      )}
      {plan.length === 0 && <p className="text-[14px] text-muted">Nothing planned for next week yet.</p>}
      <ul className="divide-y divide-line rounded-md border border-line">
        {plan.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-[14px] font-medium">{p.code ? `${p.code} - ` : ""}{p.name}</p>
              {(p.planned_start || p.planned_end) && <p className="text-[12px] text-muted">{formatShort(p.planned_start)} to {formatShort(p.planned_end)}</p>}
            </div>
            {editable && <button type="button" onClick={() => remove(p.id)} aria-label={`Remove ${p.name} from the plan`} className="grid min-h-[44px] min-w-[44px] place-items-center rounded text-danger hover:bg-red-50 sm:min-h-[32px] sm:min-w-[32px]"><Icon name="trash" size={16} /></button>}
          </li>
        ))}
      </ul>
      {editable && (
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <TextField label="Activity" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} />
          <TextField label="Code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} error={errors.code} />
          <TextField label="Start" type="date" value={form.planned_start} onChange={(e) => setForm({ ...form, planned_start: e.target.value })} error={errors.planned_start} />
          <TextField label="End" type="date" value={form.planned_end} onChange={(e) => setForm({ ...form, planned_end: e.target.value })} error={errors.planned_end} />
          <div className="sm:col-span-2 lg:col-span-4"><Button type="submit" variant="secondary" loading={busy} disabled={!form.name.trim()}><Icon name="plus" size={16} />Add to plan</Button></div>
        </form>
      )}
    </div>
  );
}
