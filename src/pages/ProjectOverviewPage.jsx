import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import Button from "../components/ui/Button.jsx";
import Card, { CardBody, CardHeader } from "../components/ui/Card.jsx";
import Badge, { StatusBadge } from "../components/ui/Badge.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import { PageSkeleton, Skeleton } from "../components/ui/Skeleton.jsx";
import { ProgressBar } from "../components/ui/Field.jsx";
import { useCreateWeek, useProject, useProjectProgress, useWeeks } from "../api/hooks.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { can } from "../lib/permissions.js";
import { formatShort, humanize, todayISO } from "../lib/format.js";
import { normalizeError } from "../lib/errors.js";

export default function ProjectOverviewPage() {
  const pid = Number(useParams().pid);
  const nav = useNavigate();
  const { user } = useAuth();
  const project = useProject(pid);
  const weeks = useWeeks(pid);
  const progress = useProjectProgress(pid, can(user, "progress.view"));
  const createWeek = useCreateWeek(pid);

  if (project.isLoading) return <PageSkeleton />;
  if (project.error || !project.data) return <ErrorState error={project.error} onRetry={project.refetch} title="We could not open this project" />;
  const p = project.data;
  const today = todayISO();
  const current = (weeks.data || []).find((w) => w.week_start <= today && today <= w.week_end);

  async function startThisWeek() {
    try { const w = await createWeek.mutateAsync(today); nav(`/projects/${pid}/weeks/${w.id}`); }
    catch (e) { toast.error(normalizeError(e).message); }
  }

  const pr = progress.data;
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="text-[13px] text-muted"><Link to="/projects" className="hover:underline">Projects</Link></nav>
          <h1 className="mt-1">{p.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted"><span>{p.reference}</span><Badge tone={p.status === "active" ? "success" : "neutral"}>{humanize(p.status)}</Badge>{p.client && <span>{p.client}</span>}{p.location && <span>{p.location}</span>}</p>
        </div>
        {current ? <Button onClick={() => nav(`/projects/${pid}/weeks/${current.id}`)}>Open this week</Button>
          : can(user, "report.create") && <Button onClick={startThisWeek} loading={createWeek.isPending}>Start this week</Button>}
      </header>

      {can(user, "progress.view") && (
        <section aria-label="Progress summary" className="grid gap-3 sm:grid-cols-3">
          {progress.isLoading ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />) : pr ? (
            <>
              <Card className="p-4"><p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Actual</p><p className="mt-1 text-[26px] font-bold">{pr.actual_pct ?? "-"}%</p><ProgressBar percent={pr.actual_pct} label="Actual progress" /></Card>
              <Card className="p-4"><p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Planned</p><p className="mt-1 text-[26px] font-bold">{pr.planned_pct ?? "-"}%</p></Card>
              <Card className="p-4"><p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Schedule</p><p className="mt-1 text-[20px] font-bold">{humanize(pr.schedule_status)}</p><p className="text-[13px] text-muted">Variance {pr.variance_pct ?? "-"}%</p></Card>
            </>
          ) : <ErrorState error={progress.error} onRetry={progress.refetch} />}
        </section>
      )}

      <Card aria-label="Reporting weeks">
        <CardHeader title="Reporting weeks" />
        <CardBody>
          {weeks.isLoading ? <Skeleton className="h-32" /> : weeks.error ? <ErrorState error={weeks.error} onRetry={weeks.refetch} /> : (weeks.data || []).length === 0 ? (
            <EmptyState title="No reporting weeks yet" body="Start the current week to create its daily reports." action={can(user, "report.create") ? <Button onClick={startThisWeek} loading={createWeek.isPending}>Start this week</Button> : undefined} />
          ) : (
            <ul className="divide-y divide-line">
              {weeks.data.map((w) => (
                <li key={w.id}>
                  <Link to={`/projects/${pid}/weeks/${w.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-canvas">
                    <span className="text-[14px] font-medium">{formatShort(w.week_start)} - {formatShort(w.week_end)}</span>
                    <span className="flex items-center gap-2 text-[12px] text-muted">{w.report_number}<StatusBadge status={w.status} />{w.weekly_stale && <Badge tone="warning">Totals out of date</Badge>}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
