import Button from "../ui/Button.jsx";
import Icon from "../ui/Icon.jsx";
import FieldInput from "./FieldInput.jsx";
import { blankRow, derive, inputFields, isRowBlank } from "../../lib/sections.js";
import { formatNumber } from "../../lib/format.js";

const DERIVED_LABELS = { man_hours: "Man-hours", remaining: "Closing balance", progress_pct: "Progress %" };

// Rows are cards in a responsive grid (not a squeezed desktop table), so they work one-handed on a phone.
export default function TableSection({ section, rows, onChange, disabled, issues, progressItems }) {
  const fields = inputFields(section).filter((f) => f.key !== "progress_item_id");
  const hasItems = section.key === "activities" && progressItems?.length > 0;

  const update = (i, patch) => onChange(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const pickItem = (i, idStr) => {
    const item = progressItems.find((p) => String(p.id) === String(idStr));
    const row = rows[i];
    if (!item) return update(i, { progress_item_id: null });
    update(i, {
      progress_item_id: item.id,
      name: row.name || item.name,
      code: row.code || item.code,
      unit: row.unit || item.unit,
      planned_qty: row.planned_qty === null || row.planned_qty === undefined || row.planned_qty === "" ? item.planned_qty : row.planned_qty,
    });
  };

  return (
    <div className="space-y-3">
      {rows.length === 0 && <p className="text-[14px] text-muted">No rows yet.</p>}
      {rows.map((row, i) => {
        const d = derive(section.key, row);
        const rowIssues = issues?.rows?.[i] || {};
        return (
          <fieldset key={row._key} disabled={disabled} className="rounded-md border border-line bg-canvas/50 p-3" aria-label={`${section.title} row ${i + 1}`}>
            <div className="mb-2 flex items-center justify-between">
              <legend className="text-[12px] font-semibold uppercase tracking-wide text-muted">Row {i + 1}</legend>
              {!disabled && (
                <button type="button" onClick={() => onChange(rows.filter((_, idx) => idx !== i))}
                        aria-label={`Remove ${section.title} row ${i + 1}`}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded px-2 text-[12px] font-medium text-danger hover:bg-red-50 sm:min-h-[32px]">
                  <Icon name="trash" size={14} />Remove
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {hasItems && (
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="label" htmlFor={`${section.key}-${row._key}-item`}>Programme item (optional)</label>
                  <select id={`${section.key}-${row._key}-item`} className="input" value={row.progress_item_id ?? ""} disabled={disabled}
                          onChange={(e) => pickItem(i, e.target.value)}>
                    <option value="">Not linked to the programme</option>
                    {progressItems.map((p) => <option key={p.id} value={p.id}>{p.code ? `${p.code} - ` : ""}{p.name}</option>)}
                  </select>
                  <p className="help">Linked activities update project progress once the report is approved.</p>
                </div>
              )}
              {fields.map((f) => (
                <div key={f.key} className={f.type === "text" ? "sm:col-span-2 lg:col-span-3" : ""}>
                  <FieldInput field={f} value={row[f.key]} onChange={(v) => update(i, { [f.key]: v })} error={rowIssues[f.key]} disabled={disabled} />
                </div>
              ))}
            </div>
            {Object.entries(d).some(([, v]) => v !== null) && (
              <p className="mt-2 flex flex-wrap gap-x-4 text-[13px] text-muted" aria-live="polite">
                {Object.entries(d).map(([k, v]) => v !== null && <span key={k}>{DERIVED_LABELS[k] || k}: <strong className="text-ink">{formatNumber(v)}</strong></span>)}
              </p>
            )}
          </fieldset>
        );
      })}
      {!disabled && (
        <Button variant="secondary" onClick={() => onChange([...rows, blankRow(section)])} className="w-full sm:w-auto">
          <Icon name="plus" size={16} />Add row
        </Button>
      )}
      {rows.length > 0 && rows.every((r) => isRowBlank(section, r)) && <p className="help">Blank rows are ignored when you save.</p>}
    </div>
  );
}
