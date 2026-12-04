import { useState } from "react";
import Card from "../ui/Card.jsx";
import Icon from "../ui/Icon.jsx";
import SectionCompletionIndicator from "./SectionCompletionIndicator.jsx";

export default function SectionShell({ section, status, readOnly, readOnlyReason, canHide, onHide, general = [], description, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = `section-body-${section.key}`;
  const required = section.required || (section.source === "builtin" && section.key === "summary"); // the day-state section is always needed
  return (
    <Card id={`section-${section.key}`} aria-label={section.title} className="scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={bodyId}
                className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 text-left sm:min-h-[36px]">
          <Icon name={open ? "chevronDown" : "chevronRight"} size={18} />
          <span className="truncate text-[16px] font-semibold sm:text-[18px]">{section.title}</span>
          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold ${required ? "bg-red-50 text-danger" : "bg-slate-100 text-muted"}`}>
            {required ? "Required" : "Optional"}
          </span>
        </button>
        <div className="flex items-center gap-3">
          <SectionCompletionIndicator status={status} />
          {canHide && !readOnly && (
            <button type="button" onClick={onHide} className="inline-flex min-h-[44px] items-center gap-1 rounded px-2 text-[12px] font-medium text-muted hover:bg-canvas hover:text-ink sm:min-h-[32px]"
                    aria-label={`Hide ${section.title} (saved data is kept)`}>
              <Icon name="eyeOff" size={14} />Hide
            </button>
          )}
        </div>
      </div>
      {open && (
        <div id={bodyId} className="border-t border-line px-4 py-4 sm:px-5">
          {description && <p className="mb-3 text-[13px] text-muted">{description}</p>}
          {readOnly && (
            <p className="mb-3 flex items-center gap-2 rounded-md bg-slate-100 px-3 py-2 text-[13px] text-slate-700">
              <Icon name="lock" size={14} />{readOnlyReason || "View only - you cannot edit this section."}
            </p>
          )}
          {general.length > 0 && (
            <ul role="alert" className="mb-3 list-disc rounded-md bg-red-50 px-6 py-2 text-[13px] text-danger">{general.map((g, i) => <li key={i}>{g}</li>)}</ul>
          )}
          {children}
        </div>
      )}
    </Card>
  );
}
