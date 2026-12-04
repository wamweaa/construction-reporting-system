import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import Button from "../components/ui/Button.jsx";
import Badge from "../components/ui/Badge.jsx";
import DataList from "../components/ui/DataList.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import Modal from "../components/ui/Modal.jsx";
import { CardsSkeleton } from "../components/ui/Skeleton.jsx";
import { TextField } from "../components/ui/Field.jsx";
import { pprs } from "../api/endpoints.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { can } from "../lib/permissions.js";
import { PPR_STATUS } from "../lib/ppr.js";
import { formatDate, formatDateTime, todayISO } from "../lib/format.js";
import { normalizeError } from "../lib/errors.js";

function CreateModal({ pid, onClose }) {
  const nav = useNavigate();
  const [title, setTitle] = useState(""), [cutoff, setCutoff] = useState(todayISO()), [error, setError] = useState(null);
  const m = useMutation({ mutationFn: () => pprs.create(pid, { title: title.trim(), cutoff_date: cutoff }), onSuccess: (r) => nav(`/projects/${pid}/progress-reports/${r.id}`), onError: (e) => setError(normalizeError(e)) });
  return (
    <Modal title="New progress report" onClose={onClose}
           footer={<><Button variant="tertiary" onClick={onClose}>Cancel</Button><Button loading={m.isPending} disabled={!title.trim() || !cutoff} onClick={() => { setError(null); m.mutate(); }}>Create</Button></>}>
      <div className="space-y-3">
        <TextField label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} error={error?.errors?.title} help="For example: Monthly progress report - November 2026" />
        <TextField label="Cutoff date" type="date" required value={cutoff} onChange={(e) => setCutoff(e.target.value)} error={error?.errors?.cutoff_date}
                   help="Only reports approved on or before this date are included." />
        {error && !Object.keys(error.errors || {}).length && <p role="alert" className="err">{error.message}</p>}
      </div>
    </Modal>
  );
}

export default function PprListPage() {
  const pid = Number(useParams().pid);
  const { user } = useAuth();
  const [creating, setCreating] = useState(false);
  const q = useQuery({ queryKey: ["pprs", pid], queryFn: () => pprs.list(pid) });
  const canCreate = can(user, "report.create");
  const add = canCreate && <Button onClick={() => setCreating(true)}>New progress report</Button>;
  const columns = [
    { key: "number", label: "Number", primary: true, render: (r) => <Link to={`/projects/${pid}/progress-reports/${r.id}`} className="text-info underline">{r.number}</Link> },
    { key: "title", label: "Title" },
    { key: "cutoff_date", label: "Cutoff", render: (r) => formatDate(r.cutoff_date) },
    { key: "progress_pct", label: "Progress", render: (r) => (r.progress_pct === null ? "-" : `${r.progress_pct}%`) },
    { key: "status", label: "Status", render: (r) => <Badge tone={PPR_STATUS[r.status]?.tone}>{PPR_STATUS[r.status]?.label || r.status}</Badge> },
    { key: "updated_at", label: "Last updated", render: (r) => formatDateTime(r.updated_at) },
  ];
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3"><div><h1>Progress reports</h1><p className="mt-1 text-[14px] text-muted">Cumulative reports built from approved daily reports up to a cutoff date.</p></div>{add}</header>
      {q.isLoading ? <CardsSkeleton count={3} /> : q.error ? <ErrorState error={q.error} onRetry={q.refetch} /> : (
        <DataList columns={columns} rows={q.data} caption="Progress reports" empty={<EmptyState title="No progress reports yet" body="Create one to summarise the project up to a cutoff date." action={add || undefined} />} />
      )}
      {creating && <CreateModal pid={pid} onClose={() => setCreating(false)} />}
    </div>
  );
}
