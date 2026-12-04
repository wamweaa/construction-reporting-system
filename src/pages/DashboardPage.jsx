import { Link } from "react-router-dom";
import Card, { CardBody, CardHeader } from "../components/ui/Card.jsx";
import { StatusBadge } from "../components/ui/Badge.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import { ButtonLink } from "../components/ui/Button.jsx";
import { CardsSkeleton, PageSkeleton } from "../components/ui/Skeleton.jsx";
import { useDashboard } from "../api/hooks.js";
import { formatDate, formatShort, humanize } from "../lib/format.js";

const CARD_LABELS = {
  drafts: "Drafts", returned_for_corrections: "Returned for corrections", submitted: "Submitted", reports_to_complete: "Reports to complete",
  pending_approvals: "Pending approvals", requiring_corrections: "Requiring corrections", active_projects: "Active projects",
  critical_safety_incidents: "Critical safety incidents", critical_issues: "Critical issues", overdue_issues: "Overdue issues",
  total_projects: "Total projects", active_users: "Active users", reports_submitted_30d: "Reports submitted (30 days)", approved_reports: "Approved reports",
};
const URGENT = new Set(["critical_safety_incidents", "critical_issues", "overdue_issues", "requiring_corrections", "returned_for_corrections"]);
const TITLES = { site_team: "What needs reporting", manager: "What needs your attention", admin: "Organisation overview", stakeholder: "Project progress", none: "Welcome" };

function Cards({ cards }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
      {Object.entries(cards).map(([k, v]) => (
        <li key={k} className="rounded-lg border border-line bg-white px-4 py-3 shadow-card">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">{CARD_LABELS[k] || humanize(k)}</p>
          <p className={`mt-1 text-[26px] font-bold leading-none ${URGENT.has(k) && v > 0 ? "text-danger" : ""}`}>{v}{URGENT.has(k) && v > 0 && <span className="sr-only"> needs attention</span>}</p>
        </li>
      ))}
    </ul>
  );
}

function Queue({ title, items, review }) {
  return (
    <Card aria-label={title}>
      <CardHeader title={title} />
      <CardBody>
        {items.length === 0 ? <p className="text-[14px] text-muted">Nothing waiting.</p> : (
          <ul className="divide-y divide-line">
            {items.map((r) => (
              <li key={r.report_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-medium">{r.report_number || `Report ${r.report_id}`}</p>
                  <p className="text-[12px] text-muted">{r.project_name} &middot; {formatShort(r.date)}</p>
                </div>
                <div className="flex items-center gap-2"><StatusBadge status={r.status} />
                  <Link to={review ? `/reports/${r.report_id}/review` : r.status === "draft" || r.status === "corrections_required" ? `/reports/${r.report_id}/edit` : `/reports/${r.report_id}`}
                        className="text-[13px] font-semibold text-info underline">{review ? "Review" : "Open"}</Link></div>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

function Weeks({ weeks }) {
  if (!weeks?.length) return null;
  return (
    <Card aria-label="Current reporting weeks">
      <CardHeader title="Current reporting week" />
      <CardBody>
        <ul className="divide-y divide-line">
          {weeks.map((w) => (
            <li key={w.project_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div><p className="text-[14px] font-medium">{w.project_name}</p>
                <p className="text-[12px] text-muted">Week of {formatDate(w.week_start)}{w.coverage ? ` - ${w.coverage.working_count + w.coverage.no_work_count} of ${w.coverage.expected_count} days reported` : " - not started"}</p></div>
              {w.weekly_report_id ? <ButtonLink variant="secondary" to={`/projects/${w.project_id}/weeks/${w.weekly_report_id}`}>Open week</ButtonLink> : <ButtonLink variant="secondary" to={`/projects/${w.project_id}`}>Start week</ButtonLink>}
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}

export default function DashboardPage() {
  const { data, isLoading, error, refetch } = useDashboard();
  if (isLoading) return <div className="space-y-4"><PageSkeleton /><CardsSkeleton /></div>;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const s = data.sections || {};
  if (data.role === "none") {
    return <EmptyState title="You are not part of a project yet" body="An administrator needs to add you to a project before you can report on it." />;
  }
  return (
    <div className="space-y-5">
      <div>
        <h1>{TITLES[data.role]}</h1>
        <p className="mt-1 text-[14px] text-muted">Hello{data.user?.name ? `, ${data.user.name}` : ""}.</p>
      </div>
      <Cards cards={data.cards} />
      <div className="grid gap-4 lg:grid-cols-2">
        {s.needs_attention && <Queue title="Needs your attention" items={s.needs_attention} />}
        {s.pending_queue && <Queue title="Waiting for review" items={s.pending_queue} review />}
        <Weeks weeks={s.current_weeks} />
        {s.delayed_activities?.length > 0 && (
          <Card aria-label="Delayed activities"><CardHeader title="Delayed activities" /><CardBody>
            <ul className="divide-y divide-line text-[14px]">{s.delayed_activities.map((a) => <li key={`${a.project_id}-${a.id}`} className="flex justify-between gap-3 py-2"><span className="truncate">{a.code ? `${a.code} - ` : ""}{a.name}</span><span className="shrink-0 font-semibold text-danger">{a.variance_pct}% vs plan</span></li>)}</ul>
          </CardBody></Card>
        )}
        {s.progress && s.progress.map((p) => (
          <Card key={p.project_id} aria-label="Progress"><CardHeader title="Overall progress" /><CardBody><p className="text-[28px] font-bold">{p.actual_pct ?? "-"}%</p><p className="text-[13px] text-muted">Planned {p.planned_pct ?? "-"}% &middot; {humanize(p.schedule_status)}</p></CardBody></Card>
        ))}
      </div>
    </div>
  );
}
