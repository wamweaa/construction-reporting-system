import { useState } from "react";
import { useParams } from "react-router-dom";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import Button from "../components/ui/Button.jsx";
import Badge from "../components/ui/Badge.jsx";
import Card, { CardBody, CardHeader } from "../components/ui/Card.jsx";
import ConfirmModal from "../components/ui/ConfirmModal.jsx";
import DataList from "../components/ui/DataList.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import Icon from "../components/ui/Icon.jsx";
import LineChart from "../components/ui/LineChart.jsx";
import Modal from "../components/ui/Modal.jsx";
import { ProgressBar, TextField } from "../components/ui/Field.jsx";
import { PageSkeleton, Skeleton } from "../components/ui/Skeleton.jsx";
import { progress as api } from "../api/endpoints.js";
import { useProjectProgress } from "../api/hooks.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { can } from "../lib/permissions.js";
import { ITEM_STATUS, emptyItem, itemPayload, itemToForm, validateItem, varianceText } from "../lib/progressItems.js";
import { formatNumber, formatShort, humanize } from "../lib/format.js";
import { normalizeError } from "../lib/errors.js";

function ItemForm({ pid, item, onClose }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(item ? itemToForm(item) : emptyItem());
  const [errors, setErrors] = useState({});
  const m = useMutation({
    mutationFn: () => (item ? api.updateItem(pid, item.id, itemPayload(form, { update: true, original: item })) : api.createItem(pid, itemPayload(form))),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["progress", pid] }); qc.invalidateQueries({ queryKey: ["progress-items", pid] }); toast.success("Saved"); onClose(); },
    onError: (e) => { const n = normalizeError(e); setErrors(Object.keys(n.errors || {}).length ? n.errors : { _form: n.message }); },
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = () => { const v = validateItem(form); setErrors(v); if (!Object.keys(v).length) m.mutate(); };
  return (
    <Modal title={item ? "Edit programme item" : "New programme item"} onClose={onClose} wide
           footer={<><Button variant="tertiary" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={m.isPending}>Save</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Name" required value={form.name} onChange={set("name")} error={errors.name} />
        <TextField label="Code" value={form.code} onChange={set("code")} error={errors.code} />
        <TextField label="Location" value={form.location} onChange={set("location")} />
        <TextField label="Unit" value={form.unit} onChange={set("unit")} />
        <TextField label="Planned quantity" inputMode="decimal" value={form.planned_qty} onChange={set("planned_qty")} error={errors.planned_qty} />
        <TextField label="Completed quantity" inputMode="decimal" value={form.completed_qty} onChange={set("completed_qty")} error={errors.completed_qty}
                   help="Items linked to daily reports take this from approved reports and cannot be set by hand." />
        <TextField label="Weight" inputMode="decimal" value={form.weight} onChange={set("weight")} error={errors.weight} help="Share of overall progress." />
        <span />
        <TextField label="Baseline start" type="date" value={form.baseline_start} onChange={set("baseline_start")} error={errors.baseline_start} />
        <TextField label="Baseline finish" type="date" value={form.baseline_finish} onChange={set("baseline_finish")} error={errors.baseline_finish} />
      </div>
      {errors._form && <p role="alert" className="err mt-3">{errors._form}</p>}
    </Modal>
  );
}

function Sources({ pid, item, onClose }) {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["progress-sources", pid, item.id], queryFn: () => api.sources(pid, item.id) });
  return (
    <Modal title={`Reports behind "${item.name}"`} onClose={onClose} wide>
      {isLoading ? <Skeleton className="h-24" /> : error ? <ErrorState error={error} onRetry={refetch} /> : data.length === 0 ? <p className="text-[14px] text-muted">No daily report is linked to this item yet.</p> : (
        <ul className="divide-y divide-line">
          {data.map((s) => (
            <li key={s.report_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <Link to={`/reports/${s.report_id}`} className="text-[14px] font-medium text-info underline">{s.report_number} - {formatShort(s.report_date)}</Link>
              <span className="flex items-center gap-2 text-[13px]">{formatNumber(s.completed_qty)} {item.unit || ""}
                <Badge tone={s.counts_towards_progress ? "success" : "neutral"}>{s.counts_towards_progress ? "Counted" : `Not counted (${humanize(s.status)})`}</Badge></span>
            </li>
          ))}
        </ul>
      )}
      <p className="help mt-3">Only approved working-day reports count towards progress.</p>
    </Modal>
  );
}

export default function ProgressPage() {
  const pid = Number(useParams().pid);
  const { user } = useAuth();
  const qc = useQueryClient();
  const progress = useProjectProgress(pid);
  const history = useQuery({ queryKey: ["progress-history", pid], queryFn: () => api.history(pid, 12) });
  const [editing, setEditing] = useState(null), [deleting, setDeleting] = useState(null), [sources, setSources] = useState(null), [delError, setDelError] = useState(null);
  const canEdit = can(user, "progress.edit");
  const recalc = useMutation({ mutationFn: () => api.recalculate(pid), onSuccess: () => { qc.invalidateQueries({ queryKey: ["progress", pid] }); qc.invalidateQueries({ queryKey: ["progress-history", pid] }); toast.success("Recalculated from approved reports"); }, onError: (e) => toast.error(normalizeError(e).message) });
  const del = useMutation({ mutationFn: () => api.removeItem(pid, deleting.id), onSuccess: () => { qc.invalidateQueries({ queryKey: ["progress", pid] }); toast.success("Deleted"); setDeleting(null); }, onError: (e) => setDelError(normalizeError(e).message) });

  if (progress.isLoading) return <PageSkeleton />;
  if (progress.error || !progress.data) return <ErrorState error={progress.error} onRetry={progress.refetch} title="We could not load progress" />;
  const p = progress.data;
  const delayed = p.items.filter((i) => i.status === "behind");

  const columns = [
    { key: "name", label: "Activity", primary: true, render: (i) => <span>{i.code ? `${i.code} - ` : ""}{i.name}{i.location ? <span className="block text-[12px] font-normal text-muted">{i.location}</span> : null}</span> },
    { key: "qty", label: "Completed / planned", render: (i) => `${formatNumber(i.completed_qty)} / ${formatNumber(i.planned_qty)} ${i.unit || ""}` },
    { key: "progress_pct", label: "Progress", render: (i) => <div className="min-w-[120px]"><ProgressBar percent={i.progress_pct ?? 0} label={`${i.name} progress`} /></div> },
    { key: "planned_pct", label: "Planned", render: (i) => (i.planned_pct === null ? "-" : `${i.planned_pct}%`) },
    { key: "variance_pct", label: "Variance", render: (i) => <span className={i.variance_pct !== null && i.variance_pct < -5 ? "font-semibold text-danger" : ""}>{varianceText(i.variance_pct)}</span> },
    { key: "status", label: "Status", render: (i) => { const [tone, text] = ITEM_STATUS[i.status] || ["neutral", humanize(i.status)]; return <Badge tone={tone}>{text}</Badge>; } },
    { key: "baseline", label: "Baseline", render: (i) => (i.baseline_start ? `${formatShort(i.baseline_start)} - ${formatShort(i.baseline_finish)}` : "-") },
  ];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div><h1>Progress</h1><p className="mt-1 text-[14px] text-muted">Planned vs actual, from approved reports only.</p></div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" loading={recalc.isPending} onClick={() => recalc.mutate()}><Icon name="refresh" size={16} />Recalculate</Button>
            <Button onClick={() => setEditing("new")}><Icon name="plus" size={16} />New item</Button>
          </div>
        )}
      </header>

      <section aria-label="Overall progress" className="grid gap-3 sm:grid-cols-4">
        {[["Actual", p.actual_pct === null ? "-" : `${p.actual_pct}%`], ["Planned", p.planned_pct === null ? "-" : `${p.planned_pct}%`], ["Variance", varianceText(p.variance_pct)], ["Schedule", humanize(p.schedule_status)]].map(([k, v]) => (
          <div key={k} className="rounded-lg border border-line bg-white px-4 py-3 shadow-card"><p className="text-[12px] font-semibold uppercase tracking-wide text-muted">{k}</p><p className={`mt-1 text-[24px] font-bold leading-none ${k === "Schedule" && p.schedule_status === "behind_schedule" ? "text-danger" : ""}`}>{v}</p></div>
        ))}
      </section>

      <Card aria-label="Progress trend">
        <CardHeader title="Trend" subtitle="Weekly, last 12 weeks" />
        <CardBody>{history.isLoading ? <Skeleton className="h-40" /> : history.error ? <ErrorState error={history.error} onRetry={history.refetch} /> :
          <LineChart points={history.data} label="Actual and planned progress over the last 12 weeks" series={[{ key: "actual_pct", label: "Actual", color: "#238636" }, { key: "planned_pct", label: "Planned", color: "#2878B5", dashed: true }]} />}</CardBody>
      </Card>

      {delayed.length > 0 && (
        <p role="status" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-[14px] text-danger"><strong>{delayed.length} delayed {delayed.length === 1 ? "activity" : "activities"}:</strong> {delayed.map((d) => d.name).join(", ")}</p>
      )}

      <DataList columns={columns} rows={p.items} caption="Programme items"
                empty={<EmptyState title="No programme items yet" body="Add the activities of your programme so daily reports can be linked to them." action={canEdit ? <Button onClick={() => setEditing("new")}>New item</Button> : undefined} />}
                actions={(i) => (
                  <>
                    <Button variant="tertiary" onClick={() => setSources(i)} aria-label={`Source reports for ${i.name}`}>Sources</Button>
                    {canEdit && <Button variant="tertiary" onClick={() => setEditing(i)} aria-label={`Edit ${i.name}`}><Icon name="edit" size={16} /></Button>}
                    {canEdit && <Button variant="tertiary" onClick={() => { setDelError(null); setDeleting(i); }} aria-label={`Delete ${i.name}`}><Icon name="trash" size={16} /></Button>}
                  </>
                )} />

      {editing && <ItemForm pid={pid} item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {sources && <Sources pid={pid} item={sources} onClose={() => setSources(null)} />}
      {deleting && <ConfirmModal title="Delete this item?" body={`"${deleting.name}" will be removed from the programme. Items that daily reports are linked to cannot be deleted.`} confirmLabel="Delete" danger
                                 loading={del.isPending} error={delError} onConfirm={() => del.mutate()} onClose={() => setDeleting(null)} />}
    </div>
  );
}
