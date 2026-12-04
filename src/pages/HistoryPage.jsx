import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import Button from "../components/ui/Button.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import Pagination from "../components/ui/Pagination.jsx";
import { CardsSkeleton } from "../components/ui/Skeleton.jsx";
import { SelectField, TextField } from "../components/ui/Field.jsx";
import { history as api } from "../api/endpoints.js";
import { ACTION_FILTERS, changedKeys, humanizeAction, parseJson } from "../lib/history.js";
import { formatDateTime } from "../lib/format.js";

const LIMIT = 50;
const show = (v) => (v === undefined ? "(not set)" : v === null ? "(cleared)" : typeof v === "object" ? JSON.stringify(v) : String(v));

function Entry({ e }) {
  const [open, setOpen] = useState(false);
  const diff = changedKeys(parseJson(e.old), parseJson(e.new));
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[14px] font-medium">{humanizeAction(e.action)}</p>
          <p className="text-[12px] text-muted">{e.actor || "System"} &middot; {formatDateTime(e.created_at)}{e.entity_id ? ` \u00B7 ${e.entity_type} #${e.entity_id}` : ""}</p>
          {e.reason && <p className="mt-1 text-[13px]">Reason: {e.reason}</p>}
        </div>
        {diff.length > 0 && <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="text-[13px] font-semibold text-info underline">{open ? "Hide changes" : `What changed (${diff.length})`}</button>}
      </div>
      {open && (
        <dl className="mt-2 grid gap-1 rounded-md bg-canvas p-3 text-[13px]">
          {diff.map((d) => (<div key={d.key} className="grid gap-1 sm:grid-cols-[10rem_1fr]"><dt className="font-semibold text-muted">{d.key.replace(/_/g, " ")}</dt><dd><span className="text-muted line-through">{show(d.before)}</span>{" \u2192 "}<span>{show(d.after)}</span></dd></div>))}
        </dl>
      )}
    </li>
  );
}

export default function HistoryPage() {
  const pid = Number(useParams().pid);
  const [action, setAction] = useState(""), [from, setFrom] = useState(""), [to, setTo] = useState(""), [offset, setOffset] = useState(0);
  const params = { ...(action ? { action } : {}), ...(from ? { date_from: from } : {}), ...(to ? { date_to: to } : {}), limit: LIMIT, offset };
  const q = useQuery({ queryKey: ["history", pid, params], queryFn: () => api.list(pid, params) });
  const reset = () => { setAction(""); setFrom(""); setTo(""); setOffset(0); };
  const filtered = action || from || to;
  return (
    <div className="space-y-4">
      <header><h1>History</h1><p className="mt-1 text-[14px] text-muted">Who did what on this project, newest first. Entries cannot be edited or removed.</p></header>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
        <SelectField label="Activity type" value={action} onChange={(e) => { setAction(e.target.value); setOffset(0); }} options={ACTION_FILTERS.map(([value, label]) => ({ value, label }))} />
        <TextField label="From" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setOffset(0); }} />
        <TextField label="To" type="date" value={to} onChange={(e) => { setTo(e.target.value); setOffset(0); }} />
        {filtered && <div className="flex items-end"><Button variant="secondary" onClick={reset}>Clear filters</Button></div>}
      </div>
      {q.isLoading ? <CardsSkeleton count={3} /> : q.error ? <ErrorState error={q.error} onRetry={q.refetch} /> : q.data.data.length === 0 ? (
        <EmptyState title={filtered ? "Nothing matches" : "No activity yet"} body={filtered ? "Try a wider date range or another activity type." : "Activity appears here as people work on the project."} />
      ) : (
        <>
          <ul className="divide-y divide-line rounded-lg border border-line bg-white px-4 shadow-card">{q.data.data.map((e) => <Entry key={e.id} e={e} />)}</ul>
          <Pagination total={q.data.total} limit={LIMIT} offset={offset} onChange={setOffset} />
        </>
      )}
    </div>
  );
}
