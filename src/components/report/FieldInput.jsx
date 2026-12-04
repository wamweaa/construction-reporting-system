import { CheckboxField, SelectField, TextArea, TextField } from "../ui/Field.jsx";

const NUMBER = new Set(["num", "number", "decimal"]);
const INTEGER = new Set(["int", "integer"]);

// One input per field type. `source` matters: builtin "text" is long-form, configured "text" is a short line.
export default function FieldInput({ field, value, onChange, error, disabled, source = "builtin" }) {
  const t = field.type;
  const common = { label: field.label, required: field.required, error, disabled };
  const v = value ?? "";
  if (t === "long_text" || (t === "text" && source === "builtin")) {
    return <TextArea rows={2} value={v} onChange={(e) => onChange(e.target.value)} {...common} />;
  }
  if (NUMBER.has(t)) return <TextField inputMode="decimal" value={v} onChange={(e) => onChange(e.target.value)} {...common} />;
  if (INTEGER.has(t)) return <TextField inputMode="numeric" value={v} onChange={(e) => onChange(e.target.value)} {...common} />;
  if (t === "date") return <TextField type="date" value={v} onChange={(e) => onChange(e.target.value)} {...common} />;
  if (t === "time") return <TextField type="time" value={v} onChange={(e) => onChange(e.target.value)} {...common} />;
  if (t === "dropdown") return <SelectField options={field.options || []} placeholder="Select..." value={v} onChange={(e) => onChange(e.target.value)} {...common} />;
  if (t === "boolean" || t === "checkbox") {
    return <CheckboxField label={field.label} checked={!!value} disabled={disabled} error={error} onChange={(e) => onChange(e.target.checked)} />;
  }
  if (t === "multi_select") {
    const chosen = Array.isArray(value) ? value : [];
    return (
      <fieldset disabled={disabled}>
        <legend className="label">{field.label}</legend>
        {(field.options || []).map((o) => (
          <CheckboxField key={o} label={o} checked={chosen.includes(o)}
                         onChange={(e) => onChange(e.target.checked ? [...chosen, o] : chosen.filter((x) => x !== o))} />
        ))}
        {error && <p role="alert" className="err">{error}</p>}
      </fieldset>
    );
  }
  if (t === "repeatable_rows") {
    return <p className="rounded-md bg-slate-100 px-3 py-2 text-[13px] text-muted">{field.label}: repeatable rows are not editable in this version of the app.</p>;
  }
  return <TextField value={v} onChange={(e) => onChange(e.target.value)} {...common} />;
}
