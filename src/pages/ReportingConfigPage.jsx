import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import Button from "../components/ui/Button.jsx";
import Card, { CardBody, CardHeader } from "../components/ui/Card.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { PageSkeleton } from "../components/ui/Skeleton.jsx";
import { CheckboxField, SelectField } from "../components/ui/Field.jsx";
import { projectAdmin } from "../api/endpoints.js";
import { useProject } from "../api/hooks.js";
import { DAYS, POLICIES } from "../lib/wizard.js";
import { normalizeError } from "../lib/errors.js";

const zones = () => { try { return Intl.supportedValuesOf("timeZone"); } catch { return ["Africa/Nairobi", "Africa/Lagos", "Africa/Johannesburg", "Europe/London", "UTC"]; } };

export default function ReportingConfigPage() {
  const pid = Number(useParams().pid);
  const project = useProject(pid);
  const profile = useQuery({ queryKey: ["profile", pid], queryFn: () => projectAdmin.profile(pid) });
  if (profile.isLoading || project.isLoading) return <PageSkeleton />;
  if (profile.error || project.error || !profile.data || !project.data) return <ErrorState error={profile.error || project.error} onRetry={() => { profile.refetch(); project.refetch(); }} />;
  return <ReportingForm key={`${project.data.approval_policy}-${JSON.stringify(profile.data)}`} pid={pid} project={project.data} profile={profile.data} />;
}

function ReportingForm({ pid, project, profile }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ ...profile, approval_policy: project.approval_policy });
  const [error, setError] = useState(null);
  const save = useMutation({
    mutationFn: async () => {
      await projectAdmin.saveProfile(pid, { working_days: f.working_days, week_start_day: f.week_start_day, timezone: f.timezone });
      if (f.approval_policy !== project.approval_policy) await projectAdmin.patchProject(pid, { approval_policy: f.approval_policy });
    },
    onSuccess: () => { toast.success("Reporting setup saved"); setError(null); qc.invalidateQueries({ queryKey: ["profile", pid] }); qc.invalidateQueries({ queryKey: ["project", pid] }); },
    onError: (e) => setError(normalizeError(e)),
  });
  const toggleDay = (d) => setF({ ...f, working_days: f.working_days.includes(d) ? f.working_days.filter((x) => x !== d) : [...f.working_days, d].sort() });
  const noDays = f.working_days.length === 0;
  return (
    <div className="space-y-4">
      <PageHeader title="Reporting setup" crumbs={[{ label: "Projects", to: "/projects" }, { label: project.name, to: `/projects/${pid}` }]}
                  subtitle="Working days, the reporting week and who approves reports." actions={<Button onClick={() => { setError(null); save.mutate(); }} disabled={noDays} loading={save.isPending}>Save</Button>} />
      <p role="status" className="rounded-md bg-blue-50 px-4 py-3 text-[13px] text-info">Changes apply to reporting weeks created from now on. Existing weeks and reports are not changed.</p>
      {error && <div role="alert" className="rounded-md bg-red-50 px-4 py-3 text-[13px] text-danger"><p className="font-semibold">{error.message}</p>{Object.entries(error.errors || {}).map(([k, m]) => <p key={k}>{k}: {m}</p>)}</div>}
      <Card aria-label="Working days"><CardHeader title="Working days" /><CardBody className="space-y-4">
        <fieldset><legend className="label">Days the site normally reports</legend><div className="flex flex-wrap gap-x-5">{DAYS.map(([d, l]) => <CheckboxField key={d} label={l} checked={f.working_days.includes(d)} onChange={() => toggleDay(d)} />)}</div>{noDays && <p role="alert" className="err">Choose at least one working day.</p>}</fieldset>
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField label="Week starts on" value={f.week_start_day} onChange={(e) => setF({ ...f, week_start_day: Number(e.target.value) })} options={DAYS.map(([d, l]) => ({ value: d, label: l }))} />
          <div><label htmlFor="tz" className="label">Timezone</label><input id="tz" list="tz-list" className="input" value={f.timezone} onChange={(e) => setF({ ...f, timezone: e.target.value })} /><datalist id="tz-list">{zones().map((z) => <option key={z} value={z} />)}</datalist></div>
        </div>
      </CardBody></Card>
      <Card aria-label="Approval"><CardHeader title="Approval policy" /><CardBody>
        <fieldset><legend className="sr-only">Who approves reports</legend>
          <div className="space-y-2">{POLICIES.map(([v, title, hint]) => (
            <label key={v} className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 ${f.approval_policy === v ? "border-primary bg-blue-50/50" : "border-line"}`}>
              <input type="radio" name="policy" className="mt-1 h-4 w-4" checked={f.approval_policy === v} onChange={() => setF({ ...f, approval_policy: v })} />
              <span><span className="block text-[14px] font-semibold">{title}</span><span className="block text-[12px] text-muted">{hint}</span></span>
            </label>))}</div>
        </fieldset>
      </CardBody></Card>
    </div>
  );
}
