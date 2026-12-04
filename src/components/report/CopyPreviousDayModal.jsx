import { useEffect, useState } from "react";
import Modal from "../ui/Modal.jsx";
import Button from "../ui/Button.jsx";
import Spinner from "../ui/Spinner.jsx";
import ErrorState from "../ui/ErrorState.jsx";
import { CheckboxField } from "../ui/Field.jsx";
import { useCopySource } from "../../api/hooks.js";
import { formatDate, humanize } from "../../lib/format.js";

const line = (row) => Object.values(row).filter(Boolean).join(" - ");

// Shows exactly what will be copied. Nothing is saved: the rows land in the editor as an unsaved template.
export default function CopyPreviousDayModal({ reportId, onApply, onClose }) {
  const { data, isLoading, error, refetch } = useCopySource(reportId);
  const [chosen, setChosen] = useState({});
  useEffect(() => { if (data) setChosen(Object.fromEntries(Object.keys(data.sections).map((k) => [k, true]))); }, [data]);
  const keys = data ? Object.keys(data.sections) : [];
  const picked = keys.filter((k) => chosen[k]);

  return (
    <Modal title="Copy previous day" onClose={onClose} wide
           footer={<>
             <Button variant="tertiary" onClick={onClose}>Cancel</Button>
             <Button disabled={!picked.length} onClick={() => onApply(Object.fromEntries(picked.map((k) => [k, data.sections[k]])))}>
               Copy into report ({picked.length})
             </Button>
           </>}>
      {isLoading && <p className="flex items-center gap-2 text-muted"><Spinner size={16} />Looking up the last working day...</p>}
      {error && <ErrorState error={error} onRetry={refetch} title="Could not load the previous day" />}
      {data && !keys.length && <p className="text-[14px]">There is no earlier working day with anything that can be copied.</p>}
      {data && keys.length > 0 && (
        <div className="space-y-4">
          <p className="text-[14px]">Copying from <strong>{formatDate(data.source_date)}</strong>. {data.notice}</p>
          {keys.map((k) => (
            <fieldset key={k} className="rounded-md border border-line p-3">
              <CheckboxField label={`${humanize(k)} (${data.sections[k].length})`} checked={!!chosen[k]} onChange={(e) => setChosen((c) => ({ ...c, [k]: e.target.checked }))} />
              <ul className="ml-8 mt-1 list-disc text-[13px] text-muted">
                {data.sections[k].slice(0, 6).map((r, i) => <li key={i}>{line(r)}</li>)}
                {data.sections[k].length > 6 && <li>and {data.sections[k].length - 6} more</li>}
              </ul>
            </fieldset>
          ))}
          <div className="rounded-md bg-slate-100 px-3 py-2 text-[13px] text-slate-700">
            <p className="font-semibold">Never copied</p>
            <p>{data.not_copied.join("; ")}.</p>
          </div>
        </div>
      )}
    </Modal>
  );
}
