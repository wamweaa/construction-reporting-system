import FieldInput from "./FieldInput.jsx";

export default function ConfiguredSection({ section, value, onChange, disabled, issues }) {
  const v = value || {};
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {(section.fields || []).map((f) => (
        <div key={f.key} className={f.type === "long_text" || f.type === "repeatable_rows" ? "sm:col-span-2" : ""}>
          <FieldInput field={f} source="configured" value={v[f.key]} onChange={(val) => onChange({ ...v, [f.key]: val })}
                      error={issues?.fields?.[f.key]} disabled={disabled} />
        </div>
      ))}
    </div>
  );
}
