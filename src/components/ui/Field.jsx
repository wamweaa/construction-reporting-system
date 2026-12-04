import { useId } from "react";

function wrap(id, label, required, help, error, children) {
  return (
    <div>
      {label && (
        <label htmlFor={id} className="label">
          {label}{required && <span className="text-danger" aria-hidden="true"> *</span>}
          {required && <span className="sr-only"> (required)</span>}
        </label>
      )}
      {children}
      {help && !error && <p id={`${id}-help`} className="help">{help}</p>}
      {error && <p id={`${id}-err`} role="alert" className="err">{error}</p>}
    </div>
  );
}

const aria = (id, help, error) => ({
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${id}-err` : help ? `${id}-help` : undefined,
});

export function TextField({ label, required, help, error, className = "", inputMode, ...rest }) {
  const id = useId();
  return wrap(id, label, required, help, error,
    <input id={id} inputMode={inputMode} required={required} className={`input ${error ? "input-error" : ""} ${className}`} {...aria(id, help, error)} {...rest} />);
}

export function TextArea({ label, required, help, error, rows = 3, ...rest }) {
  const id = useId();
  return wrap(id, label, required, help, error,
    <textarea id={id} rows={rows} required={required} className={`input ${error ? "input-error" : ""}`} {...aria(id, help, error)} {...rest} />);
}

export function SelectField({ label, required, help, error, options, placeholder, ...rest }) {
  const id = useId();
  return wrap(id, label, required, help, error,
    <select id={id} required={required} className={`input ${error ? "input-error" : ""}`} {...aria(id, help, error)} {...rest}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (typeof o === "string" ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
    </select>);
}

export function CheckboxField({ label, help, error, ...rest }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="flex min-h-[44px] cursor-pointer items-center gap-3 text-[14px] sm:min-h-[32px]">
        <input id={id} type="checkbox" className="h-5 w-5 rounded border-line text-primary" {...aria(id, help, error)} {...rest} />
        <span>{label}</span>
      </label>
      {error && <p role="alert" className="err">{error}</p>}
    </div>
  );
}

export function ProgressBar({ percent, label }) {
  const p = Math.max(0, Math.min(100, Number(percent) || 0));
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-full overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label={label || "Progress"}>
        <div className={`h-full ${p === 100 ? "bg-success" : "bg-info"}`} style={{ width: `${p}%` }} />
      </div>
      <span className="w-10 shrink-0 text-right text-[12px] font-semibold text-muted">{p}%</span>
    </div>
  );
}
