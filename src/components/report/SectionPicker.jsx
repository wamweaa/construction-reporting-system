import { useRef, useState } from "react";
import Button from "../ui/Button.jsx";
import Icon from "../ui/Icon.jsx";
import { useOutsideClick } from "../../hooks/useOutsideClick.js";

// "Add Section": only sections this user/project can actually use are listed.
export default function SectionPicker({ options, onPick }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useOutsideClick(ref, () => setOpen(false), open);
  if (!options.length) return null;
  return (
    <div ref={ref} className="relative inline-block">
      <Button variant="secondary" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="true">
        <Icon name="plus" size={16} />Add section
      </Button>
      {open && (
        <ul className="absolute left-0 z-20 mt-1 max-h-72 w-72 max-w-[85vw] overflow-y-auto rounded-md border border-line bg-white py-1 shadow-lg">
          {options.map((o) => (
            <li key={o.key}>
              <button type="button" onClick={() => { setOpen(false); onPick(o.key); }}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left text-[14px] hover:bg-canvas">
                <span>{o.title}</span>
                {o.hasData && <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-info">Restore - has data</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
