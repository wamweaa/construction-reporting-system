import { SelectField, TextArea, TextField } from "../ui/Field.jsx";
import { NO_WORK_REASONS, formatDate } from "../../lib/format.js";

export default function SummarySection({ value, onChange, disabled, issues, report }) {
  const v = value || {};
  const set = (patch) => onChange({ ...v, ...patch });
  const noWork = v.day_state === "no_work";
  return (
    <div className="space-y-4">
      <p className="text-[13px] text-muted">
        {report?.report_number} &middot; {report ? formatDate(report.report_date) : ""}
      </p>
      <fieldset disabled={disabled}>
        <legend className="label">What happened on site today?</legend>
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
          {[["working", "Work was carried out", "Record activities, manpower and the rest below."],
            ["no_work", "No work today", "A holiday, closure or weather stop. This is a report, not a missing day."]].map(([val, title, hint]) => (
            <label key={val} className={`flex min-h-[56px] cursor-pointer items-start gap-3 rounded-md border p-3 ${v.day_state === val ? "border-primary bg-blue-50/50" : "border-line"}`}>
              <input type="radio" name="day_state" value={val} checked={v.day_state === val}
                     onChange={() => set(val === "working" ? { day_state: "working", no_work_reason: null } : { day_state: "no_work" })} className="mt-1 h-4 w-4" />
              <span><span className="block text-[14px] font-semibold">{title}</span><span className="block text-[12px] text-muted">{hint}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      {noWork && (
        <SelectField label="Reason" required placeholder="Select a reason..." disabled={disabled}
                     value={v.no_work_reason ?? ""} onChange={(e) => set({ no_work_reason: e.target.value || null })}
                     options={Object.entries(NO_WORK_REASONS).map(([value, label]) => ({ value, label }))}
                     error={issues?.fields?.no_work_reason} />
      )}
      {issues?.fields?.day_state && <p role="alert" className="err">{issues.fields.day_state}</p>}
      <TextField label="Report title" value={v.report_title ?? ""} disabled={disabled} onChange={(e) => set({ report_title: e.target.value })} error={issues?.fields?.report_title} />
      <TextArea label="Summary and highlights" rows={3} value={v.executive_summary ?? ""} disabled={disabled}
                onChange={(e) => set({ executive_summary: e.target.value })} error={issues?.fields?.executive_summary} />
    </div>
  );
}
