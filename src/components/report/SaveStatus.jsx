import Spinner from "../ui/Spinner.jsx";
import Icon from "../ui/Icon.jsx";
import { SAVE_LABELS } from "../../lib/saveMachine.js";

// States: unsaved changes / saving / saved / failed (+retry) / changed by someone else (+reload).
export default function SaveStatus({ state, error, onRetry, onReload, onSaveNow, offline = false }) {
  const unsaved = state === "dirty" || state === "failed" || state === "saving";
  const label = offline && unsaved ? "Offline - kept on this device" : SAVE_LABELS[state] || "";
  return (
    <div role="status" aria-live="polite" className="flex flex-wrap items-center gap-2 text-[13px]">
      {state === "saving" && <Spinner size={14} />}
      {state === "saved" && <span className="text-success" aria-hidden="true"><Icon name="check" size={16} /></span>}
      {(state === "failed" || state === "conflict") && <span className="text-danger" aria-hidden="true"><Icon name="alert" size={16} /></span>}
      <span className={state === "failed" || state === "conflict" ? "font-semibold text-danger" : state === "dirty" ? "font-medium text-amber-800" : "text-muted"}>{label}</span>
      {state === "dirty" && onSaveNow && <button type="button" onClick={onSaveNow} className="font-semibold text-info underline">Save now</button>}
      {state === "failed" && !offline && (
        <>
          <span className="text-muted">{error?.message}</span>
          <button type="button" onClick={onRetry} className="font-semibold text-info underline">Retry</button>
        </>
      )}
      {state === "conflict" && (
        <>
          <span className="text-muted">Reload to see their changes; your unsaved edits will be lost.</span>
          <button type="button" onClick={onReload} className="font-semibold text-info underline">Reload</button>
        </>
      )}
    </div>
  );
}
