import FieldInput from "./FieldInput.jsx";
import { blankRow, inputFields } from "../../lib/sections.js";

// Single-row built-in form (weather). Draft shape is a one-element array, like the API.
export default function FormSection({ section, rows, onChange, disabled, issues }) {
  const row = rows[0] || blankRow(section);
  const set = (key, v) => onChange([{ ...row, [key]: v }]);
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {inputFields(section).map((f) => (
        <div key={f.key} className={f.type === "text" ? "sm:col-span-2 lg:col-span-3" : ""}>
          <FieldInput field={f} value={row[f.key]} onChange={(v) => set(f.key, v)} error={issues?.rows?.[0]?.[f.key] || issues?.fields?.[f.key]} disabled={disabled} />
        </div>
      ))}
    </div>
  );
}
