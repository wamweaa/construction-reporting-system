import { useState } from "react";
import toast from "react-hot-toast";
import Button from "../ui/Button.jsx";
import Modal from "../ui/Modal.jsx";
import Icon from "../ui/Icon.jsx";
import { SelectField, TextArea } from "../ui/Field.jsx";
import { useTransition } from "../../api/hooks.js";
import { ACTION_META } from "../../lib/permissions.js";
import { normalizeError } from "../../lib/errors.js";
import { humanize } from "../../lib/format.js";

const POLICY = { manager_approves: "A manager approves", admin_only: "An administrator approves", both_required: "A manager and an administrator must both approve" };

function ApprovalState({ approval }) {
  if (!approval) return null;
  return (
    <p className="text-[13px] text-muted">
      {POLICY[approval.policy] || approval.policy}.
      {approval.required.length > 1 && (
        <span className="ml-1">
          {approval.required.map((s) => (
            <span key={s} className={`mr-2 inline-flex items-center gap-1 ${approval.recorded.includes(s) ? "text-success" : "text-amber-800"}`}>
              {approval.recorded.includes(s) ? <Icon name="check" size={13} /> : <Icon name="alert" size={13} />}
              {humanize(s)}: {approval.recorded.includes(s) ? "approved" : "pending"}
            </span>
          ))}
        </span>
      )}
    </p>
  );
}

// Buttons come from what the server says is possible for this user right now; the UI never guesses.
export default function WorkflowActions({ reportId, weeklyId, workflow, sectionOptions = [], beforeAction, onDone, isWeekly }) {
  const mutation = useTransition(reportId, weeklyId);
  const [pending, setPending] = useState(null);
  const [reason, setReason] = useState("");
  const [section, setSection] = useState("");
  const [error, setError] = useState(null);
  const actions = workflow?.available_actions || [];

  async function run(action, body = {}) {
    setError(null);
    try {
      await mutation.mutateAsync({ action, ...body });
      toast.success(`${ACTION_META[action].label} - done`);
      setPending(null);
      onDone?.(action);
    } catch (e) {
      setError(normalizeError(e));
    }
  }

  async function start(action) {
    const meta = ACTION_META[action];
    if (beforeAction && !(await beforeAction(action))) return;
    if (meta.needsReason || meta.confirm) { setPending(action); setReason(""); setSection(""); setError(null); }
    else run(action);
  }

  const meta = pending ? ACTION_META[pending] : null;
  const errorEntries = error ? Object.entries(error.errors || {}) : [];
  const errorBlock = error && (
    <div role="alert" className="rounded-md bg-red-50 px-3 py-2 text-[13px] text-danger">
      <p className="font-semibold">{error.message}</p>
      {errorEntries.length > 0 && <ul className="mt-1 list-disc pl-5">{errorEntries.map(([k, m]) => <li key={k}>{k.replace(/_/g, " ")}: {String(m).replace(/_/g, " ")}</li>)}</ul>}
    </div>
  );

  return (
    <div className="space-y-3">
      <ApprovalState approval={workflow?.approval} />
      {actions.length === 0 && <p className="text-[13px] text-muted">No workflow actions are available to you for this {isWeekly ? "week" : "report"} right now.</p>}
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <Button key={a} variant={ACTION_META[a].tone} loading={mutation.isPending && !pending} onClick={() => start(a)}>{ACTION_META[a].label}</Button>
        ))}
      </div>
      {!pending && errorBlock}
      {pending && (
        <Modal title={meta.label} onClose={() => setPending(null)}
               footer={<>
                 <Button variant="tertiary" onClick={() => setPending(null)}>Cancel</Button>
                 <Button variant={pending === "reopen" ? "danger" : "primary"} loading={mutation.isPending}
                         disabled={meta.needsReason && !reason.trim()}
                         onClick={() => run(pending, { reason: reason.trim() || undefined, section: section || undefined })}>{meta.label}</Button>
               </>}>
          <div className="space-y-3">
            {pending === "approve" && <p className="text-[14px]">Approving locks this {isWeekly ? "week" : "report"}, updates project progress and freezes its PDF. You can reopen it later with a reason.</p>}
            {pending === "reopen" && <p className="text-[14px]">Reopening unlocks the report for corrections and withdraws its approval. The reason is recorded.</p>}
            {meta.needsReason && (
              <TextArea label={pending === "reopen" ? "Reason for reopening" : "What needs correcting?"} required value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />
            )}
            {pending === "return" && sectionOptions.length > 0 && (
              <SelectField label="Section (optional)" placeholder="Whole report" value={section} onChange={(e) => setSection(e.target.value)}
                           options={sectionOptions.map((s) => ({ value: s.key, label: s.title }))} help="Points the reporter to the right place." />
            )}
            {errorBlock}
          </div>
        </Modal>
      )}
    </div>
  );
}
