import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import Button from "../components/ui/Button.jsx";
import Badge from "../components/ui/Badge.jsx";
import Card, { CardBody, CardHeader } from "../components/ui/Card.jsx";
import ConfirmModal from "../components/ui/ConfirmModal.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import Icon from "../components/ui/Icon.jsx";
import Modal from "../components/ui/Modal.jsx";
import { PageSkeleton } from "../components/ui/Skeleton.jsx";
import { TextArea } from "../components/ui/Field.jsx";
import { pprs } from "../api/endpoints.js";
import { useProject } from "../api/hooks.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { PPR_ACTION_LABELS, PPR_STATUS, PPR_TEXT_FIELDS, isEditable, pprActions } from "../lib/ppr.js";
import { saveBlob } from "../lib/download.js";
import { can } from "../lib/permissions.js";
import { formatDate, formatDateTime, formatNumber, humanize } from "../lib/format.js";
import { normalizeError, userMessage } from "../lib/errors.js";

function Table({ cols, rows }) {
  if (!rows?.length) return <p className="text-[13px] text-muted">Nothing to show for this period.</p>;
  return (
    <div className="overflow-x-auto"><table className="min-w-full text-left text-[13px]">
      <thead><tr>{cols.map(([, l]) => <th key={l} scope="col" className="whitespace-nowrap border-b border-line px-2 py-2 font-semibold text-muted">{l}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className="odd:bg-canvas/60">{cols.map(([k, , f]) => <td key={k} className="px-2 py-2 align-top">{f ? f(r[k], r) : (r[k] ?? "-")}</td>)}</tr>)}</tbody>
    </table></div>
  );
}
const Pairs = ({ pairs }) => (
  <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">{pairs.map(([k, v]) => <div key={k}><dt className="text-[12px] font-semibold uppercase tracking-wide text-muted">{k}</dt><dd className="text-[14px]">{v === null || v === undefined || v === "" ? "-" : v}</dd></div>)}</dl>
);

function Content({ c }) {
  const ov = c.progress_overview || {}, mp = c.manpower || {}, q = c.quality || {}, s = c.safety || {}, cov = c.coverage || {};
  return (
    <div className="space-y-4">
      <Card aria-label="Project information"><CardHeader title="Project information" /><CardBody><Pairs pairs={Object.entries(c.project_info || {}).map(([k, v]) => [humanize(k), String(v)])} /></CardBody></Card>
      <Card aria-label="Progress overview"><CardHeader title="Progress overview" /><CardBody><Pairs pairs={[["Actual progress", ov.actual_pct == null ? "-" : `${ov.actual_pct}%`], ["Planned progress", ov.planned_pct == null ? "-" : `${ov.planned_pct}%`], ["Variance", ov.variance_pct == null ? "-" : `${ov.variance_pct}%`], ["Schedule", humanize(ov.schedule_status)]]} /></CardBody></Card>
      <Card aria-label="Progress by activity"><CardHeader title="Progress by activity" /><CardBody>
        <Table cols={[["name", "Activity", (v, r) => `${r.code ? r.code + " - " : ""}${v}`], ["completed_qty", "Completed", (v, r) => `${formatNumber(v)} / ${formatNumber(r.planned_qty)} ${r.unit || ""}`], ["progress_pct", "Actual", (v) => (v == null ? "-" : `${v}%`)], ["planned_pct", "Planned", (v) => (v == null ? "-" : `${v}%`)], ["status", "Status", (v) => humanize(v)]]} rows={c.progress_by_activity} /></CardBody></Card>
      <Card aria-label="Resources"><CardHeader title="Manpower, materials and equipment" /><CardBody className="space-y-4">
        <Pairs pairs={[["Worker-days", formatNumber(mp.worker_days, 0)], ["Man-hours", formatNumber(mp.man_hours)]]} />
        <Table cols={[["trade", "Trade"], ["worker_days", "Worker-days"], ["man_hours", "Man-hours", (v) => formatNumber(v)]]} rows={mp.by_trade} />
        <Table cols={[["material", "Material"], ["unit", "Unit"], ["received", "Received", (v) => formatNumber(v)], ["used", "Used", (v) => formatNumber(v)]]} rows={c.materials} />
        <Table cols={[["name", "Equipment"], ["hours", "Operating hours", (v) => formatNumber(v)]]} rows={c.equipment} /></CardBody></Card>
      <Card aria-label="Quality, safety and issues"><CardHeader title="Quality, safety and issues" /><CardBody className="space-y-4">
        <Pairs pairs={[["Inspections", q.inspections], ["Open defects", q.open_defects], ["Resolved defects", q.resolved_defects], ["Safety incidents", s.incidents], ["Still open", s.open]]} />
        <Table cols={[["title", "Issue"], ["priority", "Priority", (v) => humanize(v)], ["status", "Status", (v) => humanize(v)], ["due_date", "Due"]]} rows={c.issues} /></CardBody></Card>
      <Card aria-label="Coverage"><CardHeader title="Reporting coverage" /><CardBody><Pairs pairs={[["Approved daily reports", cov.approved_reports], ["Working days", cov.working_days], ["No-work days", cov.no_work_days], ["Not yet approved", cov.not_yet_approved], ["Photographs", c.photos?.count]]} /></CardBody></Card>
    </div>
  );
}

export default function PprDetailPage() {
  const { pid: p, prid: r } = useParams();
  const pid = Number(p), prid = Number(r);
  const project = useProject(pid);
  const q = useQuery({ queryKey: ["ppr", pid, prid], queryFn: () => pprs.get(pid, prid) });
  if (q.isLoading) return <PageSkeleton />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={q.refetch} title="We could not open this progress report" />;
  return <PprDetail key={q.data.updated_at} pid={pid} prid={prid} ppr={q.data} policy={project.data?.approval_policy} />;
}

function PprDetail({ pid, prid, ppr, policy }) {
  const nav = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const [text, setText] = useState(() => Object.fromEntries(PPR_TEXT_FIELDS.map(([k]) => [k, ppr.content?.[k] || ""])));
  const [returning, setReturning] = useState(false), [reason, setReason] = useState(""), [deleting, setDeleting] = useState(false), [busy, setBusy] = useState(null), [error, setError] = useState(null);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["ppr", pid, prid] }); qc.invalidateQueries({ queryKey: ["pprs", pid] }); };
  const act = useMutation({
    mutationFn: ({ name, body }) => pprs[name](pid, prid, body),
    onSuccess: (_d, { name }) => { toast.success({ generate: "Generated from approved reports", submit: "Submitted for approval", approve: "Approved - the PDF is now frozen", return: "Returned for corrections" }[name] || "Done"); setReturning(false); refresh(); },
    onError: (e) => setError(normalizeError(e)),
  });
  const saveText = useMutation({ mutationFn: () => pprs.saveText(pid, prid, text), onSuccess: () => { toast.success("Text saved"); refresh(); }, onError: (e) => setError(normalizeError(e)) });
  const del = useMutation({ mutationFn: () => pprs.remove(pid, prid), onSuccess: () => { toast.success("Deleted"); nav(`/projects/${pid}/progress-reports`); }, onError: (e) => setError(normalizeError(e)) });

  const actions = pprActions(ppr, user, policy);
  const editable = isEditable(ppr) && can(user, "report.edit");
  const hasContent = !!ppr.content && Object.keys(ppr.content).length > 0;
  const dirtyText = hasContent && PPR_TEXT_FIELDS.some(([k]) => (text[k] || "") !== (ppr.content[k] || ""));

  async function pdf() {
    setBusy("pdf");
    try { saveBlob(await pprs.pdf(pid, prid), `${ppr.number}.pdf`); } catch (e) { toast.error(userMessage(e)); } finally { setBusy(null); }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="text-[13px] text-muted"><Link to={`/projects/${pid}/progress-reports`} className="hover:underline">Progress reports</Link></nav>
          <h1 className="mt-1">{ppr.title}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted"><span>{ppr.number}</span><Badge tone={PPR_STATUS[ppr.status]?.tone}>{PPR_STATUS[ppr.status]?.label}</Badge><span>Cutoff {formatDate(ppr.cutoff_date)}</span>{ppr.generated_at && <span>Generated {formatDateTime(ppr.generated_at)}</span>}</p>
        </div>
        {hasContent && can(user, "pdf.generate") && <Button variant="secondary" loading={busy === "pdf"} onClick={pdf}><Icon name="download" size={16} />{ppr.status === "approved" ? "Approved PDF" : "Download PDF"}</Button>}
      </header>

      {ppr.status === "approved" && <p role="status" className="flex items-center gap-2 rounded-md border border-green-300 bg-green-50 px-4 py-3 text-[14px] text-green-900"><Icon name="lock" size={16} />Approved {formatDateTime(ppr.approved_at)}. The content and PDF are frozen.</p>}
      {ppr.status === "corrections_required" && ppr.return_reason && <div role="status" className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-[14px] text-amber-900"><p className="font-semibold">Corrections requested</p><p>{ppr.return_reason}</p></div>}
      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-[13px] text-danger">{error.message}</p>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          {!hasContent ? (
            <div className="rounded-lg border border-dashed border-line bg-white p-8 text-center"><h3>Not generated yet</h3><p className="mt-1 text-[14px] text-muted">Generate the report to collect everything approved up to {formatDate(ppr.cutoff_date)}.</p></div>
          ) : (
            <>
              <Card aria-label="Written sections">
                <CardHeader title="Written sections" actions={editable && <Button disabled={!dirtyText} loading={saveText.isPending} onClick={() => { setError(null); saveText.mutate(); }}>Save text</Button>} />
                <CardBody className="space-y-3">
                  {PPR_TEXT_FIELDS.map(([k, l]) => <TextArea key={k} label={l} rows={4} value={text[k] || ""} disabled={!editable} onChange={(e) => setText({ ...text, [k]: e.target.value })} />)}
                  <p className="help">This text is kept when you regenerate the figures.</p>
                </CardBody>
              </Card>
              <Content c={ppr.content} />
            </>
          )}
        </div>
        <aside className="space-y-4" aria-label="Progress report actions">
          <Card aria-label="Workflow"><CardHeader title="Workflow" /><CardBody className="space-y-2">
            {actions.length === 0 && <p className="text-[13px] text-muted">No actions are available to you right now.</p>}
            {actions.map((a) => (
              <Button key={a} variant={a === "approve" || a === "submit" ? "primary" : a === "delete" ? "danger" : "secondary"} className="w-full" loading={act.isPending && act.variables?.name === a}
                      onClick={() => { setError(null); if (a === "return") setReturning(true); else if (a === "delete") setDeleting(true); else act.mutate({ name: a }); }}>{PPR_ACTION_LABELS[a]}</Button>
            ))}
          </CardBody></Card>
          <Card aria-label="Sources"><CardHeader title="Sources" subtitle="Approved daily reports used" /><CardBody><p className="text-[14px]">{ppr.sources?.length ?? 0} report{ppr.sources?.length === 1 ? "" : "s"}</p></CardBody></Card>
        </aside>
      </div>

      {returning && (
        <Modal title="Request corrections" onClose={() => setReturning(false)} footer={<><Button variant="tertiary" onClick={() => setReturning(false)}>Cancel</Button><Button disabled={!reason.trim()} loading={act.isPending} onClick={() => act.mutate({ name: "return", body: reason.trim() })}>Return for corrections</Button></>}>
          <TextArea label="What needs correcting?" required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Modal>
      )}
      {deleting && <ConfirmModal title="Delete this draft?" body="The draft progress report will be removed." confirmLabel="Delete" danger loading={del.isPending} onConfirm={() => del.mutate()} onClose={() => setDeleting(false)} />}
    </div>
  );
}
