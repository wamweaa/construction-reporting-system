import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import Button from "../components/ui/Button.jsx";
import Card, { CardBody, CardHeader } from "../components/ui/Card.jsx";
import Icon from "../components/ui/Icon.jsx";
import Badge, { StatusBadge } from "../components/ui/Badge.jsx";
import { TextArea } from "../components/ui/Field.jsx";
import { CardsSkeleton, PageSkeleton, Skeleton } from "../components/ui/Skeleton.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import DailyCard from "../components/report/DailyCard.jsx";
import ConfiguredSection from "../components/report/ConfiguredSection.jsx";
import ValidationPanel from "../components/report/ValidationPanel.jsx";
import WorkflowActions from "../components/report/WorkflowActions.jsx";
import PdfActions from "../components/report/PdfActions.jsx";
import NextWeekPlan from "../components/report/NextWeekPlan.jsx";
import {
  useCoverage, useCreateDaily, useCreateWeek, useProject, useRegenerateWeekly, useSaveWeekly, useWeekly, useWeeklyEditor,
  useWeeklySummary, useWeeks, useWorkflow,
} from "../api/hooks.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { can } from "../lib/permissions.js";
import { adjacentWeekStart, buildDayCards, overallWeekState, weekRange, weekSummary } from "../lib/dayCards.js";
import { formatNumber, todayISO } from "../lib/format.js";
import { buildWeeklyPayload } from "../lib/payload.js";
import { groupErrors, normalizeError } from "../lib/errors.js";
import { initialDraft } from "../lib/sections.js";
import { validateWeek } from "../lib/validation.js";

const WEEK_STATE = { complete: ["success", "All days reported and approved"], in_progress: ["info", "In progress"], not_started: ["neutral", "Not started"] };

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-lg border border-line bg-white px-4 py-3 shadow-card">
      <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-[24px] font-bold leading-none">{value}</p>
      {hint && <p className="mt-1 text-[12px] text-muted">{hint}</p>}
    </div>
  );
}

export default function WeeklyWorkspacePage() {
  const { pid: pidParam, wid: widParam } = useParams();
  const pid = Number(pidParam), wid = Number(widParam);
  const nav = useNavigate();
  const { user } = useAuth();
  const { data: project } = useProject(pid);
  const weekly = useWeekly(wid);
  const coverage = useCoverage(wid);
  const totals = useWeeklySummary(wid);
  const workflow = useWorkflow(wid);
  const weeklyEditor = useWeeklyEditor(wid);
  const weeks = useWeeks(pid);
  const createDaily = useCreateDaily(wid);
  const createWeek = useCreateWeek(pid);
  const regenerate = useRegenerateWeekly(wid);
  const [creatingDate, setCreatingDate] = useState(null);
  const cardsRef = useRef(null);

  const today = todayISO();
  const cards = useMemo(() => buildDayCards(coverage.data, today), [coverage.data, today]);
  const sum = useMemo(() => weekSummary(coverage.data, cards), [coverage.data, cards]);
  const validation = useMemo(() => validateWeek(cards, weekly.data), [cards, weekly.data]);

  if (weekly.isLoading) return <PageSkeleton />;
  if (weekly.error || !weekly.data) return <ErrorState error={weekly.error} onRetry={weekly.refetch} title="We could not open this week" />;
  const w = weekly.data;
  const editableWeek = w.status === "draft" || w.status === "corrections_required";
  const state = WEEK_STATE[overallWeekState(sum, cards)];

  async function create(date) {
    setCreatingDate(date);
    try {
      const r = await createDaily.mutateAsync(date);
      nav(`/reports/${r.id}/edit`);
    } catch (e) { toast.error(normalizeError(e).message); setCreatingDate(null); }
  }

  async function goToWeek(direction) {
    const start = adjacentWeekStart(w, direction);
    const found = (weeks.data || []).find((x) => x.week_start === start);
    if (found) return nav(`/projects/${pid}/weeks/${found.id}`);
    if (!can(user, "report.create")) return toast("There is no report for that week yet.");
    try { const created = await createWeek.mutateAsync(start); nav(`/projects/${pid}/weeks/${created.id}`); } catch (e) { toast.error(normalizeError(e).message); }
  }

  const jump = (item) => {
    if (item.reportId) { nav(`/reports/${item.reportId}`); return; }
    const el = cardsRef.current?.querySelector(`[aria-label^="${cards.find((c) => c.date === item.date)?.label}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const t = totals.data?.summary;
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
            <Link to="/projects" className="hover:underline">Projects</Link> / <Link to={`/projects/${pid}`} className="hover:underline">{project?.name || "Project"}</Link>
          </nav>
          <h1 className="mt-1">Week of {weekRange(w)}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-muted">
            <span>{w.report_number}</span><StatusBadge status={w.status} /><Badge tone={state[0]}>{state[1]}</Badge>
            {coverage.data && <span>{sum.text}</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => goToWeek(-1)} aria-label="Previous week"><Icon name="chevronLeft" size={16} />Previous</Button>
          <Button variant="secondary" onClick={() => goToWeek(1)} aria-label="Next week">Next<Icon name="chevronRight" size={16} /></Button>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <section aria-label="Weekly progress summary" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Days reported" value={`${sum.reported}/${sum.expected}`} hint={sum.noWork ? `${sum.noWork} no-work` : undefined} />
            <Stat label="Missing days" value={sum.missing} hint={sum.missing ? "No report yet" : "None"} />
            <Stat label="Worker-days" value={t ? formatNumber(t.worker_days, 0) : "-"} />
            <Stat label="Man-hours" value={t ? formatNumber(t.man_hours) : "-"} />
          </section>
          {w.weekly_stale && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
              <span>Daily reports changed since the weekly totals were last stored.</span>
              {can(user, "report.edit") && <Button variant="secondary" loading={regenerate.isPending} onClick={() => regenerate.mutate(undefined, { onError: (e) => toast.error(normalizeError(e).message), onSuccess: () => toast.success("Weekly totals refreshed") })}><Icon name="refresh" size={16} />Refresh totals</Button>}
            </div>
          )}

          <section aria-labelledby="daily-heading">
            <h2 id="daily-heading" className="mb-3">Daily reports</h2>
            {coverage.isLoading ? <CardsSkeleton /> : coverage.error ? <ErrorState error={coverage.error} onRetry={coverage.refetch} /> : (
              <ul ref={cardsRef} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {cards.map((c) => <DailyCard key={c.date} card={c} onCreate={create} creating={creatingDate === c.date} allowCreate={can(user, "report.create")} />)}
              </ul>
            )}
          </section>

          {t && (t.activities.length > 0 || t.materials.length > 0) && (
            <Card aria-label="Week totals">
              <CardHeader title="Activities this week" subtitle="Totals from the daily reports" />
              <CardBody>
                <ul className="divide-y divide-line text-[14px]">
                  {t.activities.slice(0, 10).map((a) => <li key={`${a.code}-${a.name}`} className="flex justify-between gap-3 py-2"><span className="truncate">{a.code ? `${a.code} - ` : ""}{a.name}</span><span className="shrink-0 font-semibold">{formatNumber(a.completed_qty)} {a.unit || ""}</span></li>)}
                </ul>
              </CardBody>
            </Card>
          )}

          <WeeklySections key={w.version} wid={wid} weekly={w} editor={weeklyEditor} />

          <Card aria-label="Next week plan">
            <CardHeader title="Next week plan" />
            <CardBody>
              {weeklyEditor.data ? <NextWeekPlan weeklyId={wid} plan={weeklyEditor.data.next_week_plan} adherence={weeklyEditor.data.plan_adherence} editable={editableWeek && can(user, "report.edit")} /> : <Skeleton className="h-24" />}
            </CardBody>
          </Card>
        </div>

        <aside className="space-y-4" aria-label="Week side panel">
          <ValidationPanel title="Week checks" blocking={validation.blocking} warnings={validation.warnings} onJump={jump} />
          <Card aria-label="Workflow">
            <CardHeader title="Weekly workflow" subtitle="Approval needs every daily report approved first." />
            <CardBody><WorkflowActions reportId={wid} weeklyId={wid} workflow={workflow.data} isWeekly /></CardBody>
          </Card>
          <Card aria-label="PDF">
            <CardHeader title="PDF" />
            <CardBody><PdfActions report={w} canPresentation={can(user, "pdf.generate")} /></CardBody>
          </Card>
        </aside>
      </div>
    </div>
  );
}

// Weekly summary + weekly-only configured sections, saved explicitly (not autosaved).
function WeeklySections({ wid, weekly, editor }) {
  const save = useSaveWeekly(wid);
  const data = editor.data;
  const [draft, setDraft] = useState(null);
  const [orig, setOrig] = useState(null);
  const [summary, setSummary] = useState("");
  const [origSummary, setOrigSummary] = useState("");
  const [errors, setErrors] = useState(null);

  useEffect(() => {
    if (!data) return;
    setDraft(initialDraft(data.sections)); setOrig(initialDraft(data.sections));
    setSummary(data.executive_summary || ""); setOrigSummary(data.executive_summary || "");
  }, [data]);

  if (editor.isLoading || !data || !draft) return <Skeleton className="h-40" />;
  if (editor.error) return <ErrorState error={editor.error} onRetry={editor.refetch} />;
  const payload = buildWeeklyPayload({ sections: data.sections, draft, original: orig, summary, originalSummary: origSummary, version: weekly.version });
  const locked = !data.editable;
  const grouped = groupErrors(errors?.errors);

  async function submit() {
    setErrors(null);
    try { await save.mutateAsync(payload); toast.success("Weekly sections saved"); }
    catch (e) { const n = normalizeError(e); setErrors(n); toast.error(n.message); }
  }

  return (
    <Card aria-label="Weekly sections">
      <CardHeader title="Weekly summary" actions={!locked && <Button onClick={submit} disabled={!payload} loading={save.isPending}>Save weekly sections</Button>} />
      <CardBody className="space-y-4">
        {locked && <p className="flex items-center gap-2 text-[13px] text-muted"><Icon name="lock" size={14} />This week is {weekly.status.replace(/_/g, " ")} and locked.</p>}
        <TextArea label="Executive summary and key accomplishments" rows={4} value={summary} disabled={locked || !data.can_edit_summary} onChange={(e) => setSummary(e.target.value)} />
        {data.sections.map((s) => (
          <fieldset key={s.key} className="rounded-md border border-line p-3">
            <legend className="px-1 text-[14px] font-semibold">{s.title}</legend>
            <ConfiguredSection section={s} value={draft[s.key]} onChange={(v) => setDraft({ ...draft, [s.key]: v })} disabled={locked || !s.can_edit} issues={grouped.bySection[s.key]} />
          </fieldset>
        ))}
        {errors && !Object.keys(errors.errors || {}).length && <p role="alert" className="err">{errors.message}</p>}
      </CardBody>
    </Card>
  );
}
