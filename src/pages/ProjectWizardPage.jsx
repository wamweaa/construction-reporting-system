import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import Card, { CardBody } from "../components/ui/Card.jsx";
import Icon from "../components/ui/Icon.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { CheckboxField, TextField } from "../components/ui/Field.jsx";
import { projectAdmin, members, projects, templates, users } from "../api/endpoints.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { can } from "../lib/permissions.js";
import { DAYS, POLICIES, STEPS, buildPlan, createBody, emptyWizard, validateStep } from "../lib/wizard.js";
import { normalizeError } from "../lib/errors.js";
import { humanize } from "../lib/format.js";

export default function ProjectWizardPage() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const [step, setStep] = useState(0), [d, setD] = useState(emptyWizard), [errors, setErrors] = useState({}), [running, setRunning] = useState(false), [result, setResult] = useState(null);
  const canAdmin = can(user, "section.admin");
  const dir = useQuery({ queryKey: ["directory"], queryFn: users.directory, enabled: step === 1 });
  const tpls = useQuery({ queryKey: ["templates", "published"], queryFn: () => templates.list({ status: "published" }), enabled: canAdmin && step === 3 });
  const set = (patch) => setD((x) => ({ ...x, ...patch }));
  const toggle = (key, v) => set({ [key]: d[key].includes(v) ? d[key].filter((x) => x !== v) : [...d[key], v] });

  const next = () => { const e = validateStep(step, d); setErrors(e); if (!Object.keys(e).length) setStep((s) => Math.min(STEPS.length - 1, s + 1)); };
  const plan = buildPlan(d, { canAdmin });

  async function create() {
    setRunning(true);
    const done = [], failed = [];
    let project = null;
    try { project = await projects.create(createBody(d)); done.push("Created the project"); }
    catch (e) { setRunning(false); const n = normalizeError(e); setErrors(n.errors || {}); setResult({ fatal: n.message }); if (n.errors?.reference || n.errors?.name) setStep(0); return; }
    const run = async (label, fn) => { try { await fn(); done.push(label); } catch (e) { failed.push(`${label}: ${normalizeError(e).message}`); } };
    for (const s of plan.slice(1)) {
      if (s.id === "settings") await run(s.label, () => projectAdmin.patchProject(project.id, { approval_policy: d.approval_policy, ...(d.planned_completion ? { planned_completion: d.planned_completion } : {}) }));
      else if (s.id === "profile") await run(s.label, () => projectAdmin.saveProfile(project.id, { working_days: d.working_days, week_start_day: d.week_start_day, timezone: d.timezone }));
      else if (s.id.startsWith("member:")) await run(`${s.label} #${s.userId}`, () => members.add(project.id, { user_id: s.userId }));
      else if (s.id === "sections") await run(s.label, () => projectAdmin.saveSections(project.id, { sections: d.templates.map((key, i) => ({ key, enabled: true, order_index: 100 + i * 10 })) }));
    }
    qc.invalidateQueries({ queryKey: ["projects"] });
    setRunning(false);
    setResult({ projectId: project.id, done, failed });
    if (!failed.length) nav(`/projects/${project.id}`);
  }

  if (result?.projectId) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <PageHeader title="Project created" />
        <Card aria-label="Result"><CardBody className="space-y-3">
          <p className="flex items-center gap-2 text-[14px] text-success"><Icon name="check" size={16} />{d.name} is ready.</p>
          {result.failed.length > 0 && (<div role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-[13px] text-amber-900"><p className="font-semibold">Some follow-up steps did not finish:</p><ul className="list-disc pl-5">{result.failed.map((f) => <li key={f}>{f}</li>)}</ul><p className="mt-1">You can finish these from the project's settings pages.</p></div>)}
          <Link to={`/projects/${result.projectId}`} className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-4 font-semibold text-white">Open the project</Link>
        </CardBody></Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title="New project" crumbs={[{ label: "Projects", to: "/projects" }]} subtitle="Only the first step is required. Everything else can be set up later." />
      <ol aria-label="Steps" className="flex flex-wrap gap-2">
        {STEPS.map((s, i) => (<li key={s} aria-current={i === step ? "step" : undefined} className={`rounded-full border px-3 py-1 text-[12px] font-semibold ${i === step ? "border-primary bg-primary text-white" : i < step ? "border-green-300 bg-green-50 text-green-800" : "border-line text-muted"}`}>{i < step ? "\u2713 " : `${i + 1}. `}{s}</li>))}
      </ol>
      {result?.fatal && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-[13px] text-danger">{result.fatal}</p>}

      <Card aria-label={STEPS[step]}><CardBody className="space-y-4">
        {step === 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Project name" required value={d.name} onChange={(e) => set({ name: e.target.value })} error={errors.name} />
            <TextField label="Reference" required value={d.reference} onChange={(e) => set({ reference: e.target.value })} error={errors.reference} help="A short unique code used in report numbers, e.g. TW-001." />
            <TextField label="Client" value={d.client} onChange={(e) => set({ client: e.target.value })} />
            <TextField label="Location" value={d.location} onChange={(e) => set({ location: e.target.value })} />
          </div>
        )}
        {step === 1 && (
          <div>
            <p className="mb-2 text-[14px]">You are added automatically. Pick anyone else who should work on this project (optional).</p>
            {dir.isLoading ? <p className="text-muted">Loading people...</p> : dir.error ? <p role="alert" className="err">{normalizeError(dir.error).message}. You can add members after creating the project.</p> : (
              <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-md border border-line">
                {(dir.data || []).filter((u) => u.id !== user.id).map((u) => (<li key={u.id} className="px-3"><CheckboxField label={<span>{u.name || u.email} <span className="text-muted">({u.email})</span> {u.roles.map((r) => <Badge key={r} className="ml-1">{humanize(r)}</Badge>)}</span>} checked={d.members.includes(u.id)} onChange={() => toggle("members", u.id)} /></li>))}
              </ul>
            )}
          </div>
        )}
        {step === 2 && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Start date" type="date" value={d.start_date} onChange={(e) => set({ start_date: e.target.value })} />
              <TextField label="Planned completion" type="date" value={d.planned_completion} onChange={(e) => set({ planned_completion: e.target.value })} error={errors.planned_completion} />
            </div>
            <fieldset><legend className="label">Working days</legend><div className="flex flex-wrap gap-x-5">{DAYS.map(([n, l]) => <CheckboxField key={n} label={l} checked={d.working_days.includes(n)} onChange={() => toggle("working_days", n)} />)}</div>{errors.working_days && <p role="alert" className="err">{errors.working_days}</p>}</fieldset>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label htmlFor="wsd" className="label">Week starts on</label><select id="wsd" className="input" value={d.week_start_day} onChange={(e) => set({ week_start_day: Number(e.target.value) })}>{DAYS.map(([n, l]) => <option key={n} value={n}>{l}</option>)}</select></div>
              <TextField label="Timezone" value={d.timezone} onChange={(e) => set({ timezone: e.target.value })} />
            </div>
          </div>
        )}
        {step === 3 && (
          <div className="space-y-4">
            <fieldset><legend className="label">Who approves reports?</legend><div className="space-y-2">{POLICIES.map(([v, t, h]) => (
              <label key={v} className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 ${d.approval_policy === v ? "border-primary bg-blue-50/50" : "border-line"}`}><input type="radio" name="policy" className="mt-1 h-4 w-4" checked={d.approval_policy === v} onChange={() => set({ approval_policy: v })} /><span><span className="block text-[14px] font-semibold">{t}</span><span className="block text-[12px] text-muted">{h}</span></span></label>))}</div></fieldset>
            <fieldset><legend className="label">Extra report sections (optional)</legend>
              {!canAdmin ? <p className="text-[13px] text-muted">An administrator can switch on extra sections later.</p> : tpls.isLoading ? <p className="text-muted">Loading...</p> : (tpls.data || []).length === 0 ? <p className="text-[13px] text-muted">No published templates yet.</p> :
                (tpls.data || []).map((t) => <CheckboxField key={t.key} label={`${t.title} (${t.key})`} checked={d.templates.includes(t.key)} onChange={() => toggle("templates", t.key)} />)}
            </fieldset>
          </div>
        )}
        {step === 4 && (
          <div className="space-y-3">
            <dl className="grid gap-3 text-[14px] sm:grid-cols-2">
              {[["Name", d.name], ["Reference", d.reference], ["Client", d.client || "-"], ["Location", d.location || "-"], ["Dates", `${d.start_date || "not set"} to ${d.planned_completion || "not set"}`],
                ["Working days", d.working_days.map((n) => DAYS[n][1]).join(", ")], ["Approval", POLICIES.find((p) => p[0] === d.approval_policy)[1]], ["Extra team members", String(d.members.length)]].map(([k, v]) => (
                <div key={k}><dt className="text-[12px] font-semibold uppercase tracking-wide text-muted">{k}</dt><dd>{v}</dd></div>))}
            </dl>
            <p className="text-[13px] text-muted">{plan.length} step{plan.length === 1 ? "" : "s"} will run: {plan.map((p) => p.label).join(", ")}.</p>
          </div>
        )}
      </CardBody></Card>

      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="secondary" disabled={step === 0 || running} onClick={() => setStep((s) => s - 1)}>Back</Button>
        {step < STEPS.length - 1 ? <Button onClick={next}>{step === 0 ? "Continue" : "Next"}</Button> : <Button onClick={create} loading={running}>Create project</Button>}
      </div>
    </div>
  );
}
