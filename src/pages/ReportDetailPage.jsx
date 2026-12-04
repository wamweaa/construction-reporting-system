import { Link, Navigate, useMatch, useParams } from "react-router-dom";
import Card, { CardBody, CardHeader } from "../components/ui/Card.jsx";
import { ButtonLink } from "../components/ui/Button.jsx";
import Icon from "../components/ui/Icon.jsx";
import { DayStateBadge, StatusBadge } from "../components/ui/Badge.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import { PageSkeleton } from "../components/ui/Skeleton.jsx";
import ReadOnlySection from "../components/report/ReadOnlySection.jsx";
import WorkflowActions from "../components/report/WorkflowActions.jsx";
import PdfActions from "../components/report/PdfActions.jsx";
import PhotoUploader from "../components/report/PhotoUploader.jsx";
import ValidationPanel from "../components/report/ValidationPanel.jsx";
import { useEditor, useWorkflow } from "../api/hooks.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { can } from "../lib/permissions.js";
import { formatDate, formatDateTime } from "../lib/format.js";
import { initialDraft } from "../lib/sections.js";
import { validateDraft } from "../lib/validation.js";

// Read-only report + review. /reports/:rid/review is the same page with the review checklist up front.
export default function ReportDetailPage() {
  const rid = Number(useParams().rid);
  const reviewMode = !!useMatch("/reports/:rid/review");
  const { user } = useAuth();
  const { data, isLoading, error, refetch } = useEditor(rid);
  const { data: workflow } = useWorkflow(rid);
  if (isLoading) return <PageSkeleton />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} title="We could not open this report" />;
  const r = data.report;
  if (r.report_type === "weekly") return <Navigate to={`/projects/${r.project_id}/weeks/${r.id}`} replace />;

  const draft = initialDraft(data.sections);
  const checks = validateDraft(data.sections, draft);
  const canEdit = data.editable && can(user, "report.edit");
  const sectionOptions = data.sections.map((s) => ({ key: s.key, title: s.title }));

  const summary = (
    <Card aria-label="Report information">
      <CardBody className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        <div><p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Date</p><p>{formatDate(r.report_date)}</p></div>
        <div><p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Day state</p><DayStateBadge state={r.day_state} reason={r.no_work_reason} /></div>
        <div><p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Submitted</p><p>{formatDateTime(r.submitted_at)}</p></div>
        <div><p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Approved</p><p>{r.status === "approved" ? formatDateTime(r.approved_at) : "-"}</p></div>
      </CardBody>
    </Card>
  );

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
            <Link to={r.parent_weekly_id ? `/projects/${r.project_id}/weeks/${r.parent_weekly_id}` : `/projects/${r.project_id}`} className="hover:underline">Back to the week</Link>
          </nav>
          <h1 className="mt-1">{reviewMode ? "Review: " : ""}{formatDate(r.report_date)}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted"><span>{r.report_number}</span><StatusBadge status={r.status} /></p>
        </div>
        {canEdit && <ButtonLink to={`/reports/${rid}/edit`}>Edit report</ButtonLink>}
      </header>

      {r.status === "approved" && <p role="status" className="flex items-center gap-2 rounded-md border border-green-300 bg-green-50 px-4 py-3 text-[14px] text-green-900"><Icon name="lock" size={16} />This report is approved and locked. Its PDF is frozen.</p>}
      {r.return_reason && r.status === "corrections_required" && (
        <div role="status" className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-[14px] text-amber-900"><p className="font-semibold">Corrections requested</p><p>{r.return_reason}</p></div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          {summary}
          {data.sections.map((s) => <ReadOnlySection key={s.key} section={s} />)}
          <Card aria-label="Photographs"><CardHeader title="Photographs" /><CardBody><PhotoUploader reportId={rid} editable={false} /></CardBody></Card>
        </div>
        <aside className="space-y-4" aria-label="Review side panel">
          {reviewMode && <ValidationPanel title="Review checklist" blocking={checks.blocking} warnings={checks.warnings} />}
          <Card aria-label="Workflow"><CardHeader title="Workflow" /><CardBody>
            <WorkflowActions reportId={rid} weeklyId={r.parent_weekly_id} workflow={workflow} sectionOptions={sectionOptions} />
          </CardBody></Card>
          <Card aria-label="PDF"><CardHeader title="PDF" /><CardBody><PdfActions report={r} /></CardBody></Card>
        </aside>
      </div>
    </div>
  );
}
