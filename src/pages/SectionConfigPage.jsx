import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import Card, { CardBody, CardHeader } from "../components/ui/Card.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import Icon from "../components/ui/Icon.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { PageSkeleton } from "../components/ui/Skeleton.jsx";
import { CheckboxField, TextField } from "../components/ui/Field.jsx";
import { projectAdmin } from "../api/endpoints.js";
import { useProject } from "../api/hooks.js";
import { buildPreview, configured, effectivePdfOrder, moveConfigured, movePdfKey, toSavePayload, updateSection } from "../lib/sectionConfig.js";
import { normalizeError } from "../lib/errors.js";

export default function SectionConfigPage() {
  const pid = Number(useParams().pid);
  const project = useProject(pid);
  const q = useQuery({ queryKey: ["admin-sections", pid], queryFn: () => projectAdmin.sections(pid) });
  if (q.isLoading) return <PageSkeleton />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={q.refetch} />;
  return <SectionConfigForm pid={pid} project={project.data} data={q.data} />;
}

const initSections = (d) => d.sections.map((s) => ({ ...s, origTitle: s.title }));

function SectionConfigForm({ pid, project, data }) {
  const qc = useQueryClient();
  const [sections, setSections] = useState(() => initSections(data));
  const [hidden, setHidden] = useState(() => new Set(data.pdf.hidden_keys));
  const [pdfOrder, setPdfOrder] = useState(() => effectivePdfOrder(data.sections, data.pdf.section_order));
  const [notice, setNotice] = useState(data.notice);
  const [error, setError] = useState(null);
  const load = (d) => { setSections(initSections(d)); setHidden(new Set(d.pdf.hidden_keys)); setPdfOrder(effectivePdfOrder(d.sections, d.pdf.section_order)); setNotice(d.notice); };
  const save = useMutation({
    mutationFn: () => projectAdmin.saveSections(pid, toSavePayload(sections, hidden, pdfOrder)),
    onSuccess: (d) => { toast.success("Section setup saved"); load(d); qc.setQueryData(["admin-sections", pid], d); setError(null); },
    onError: (e) => setError(normalizeError(e)),
  });

  const conf = configured(sections).sort((a, b) => a.order - b.order);
  const titleOf = (k) => sections.find((s) => s.key === k)?.title || k;
  const toggleHidden = (k) => setHidden((h) => { const n = new Set(h); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const preview = buildPreview(sections);

  return (
    <div className="space-y-4">
      <PageHeader title="Sections" crumbs={[{ label: "Projects", to: "/projects" }, { label: project?.name || "Project", to: `/projects/${pid}` }]}
                  subtitle="Choose which extra sections appear in this project's reports, their order, and what the PDF shows." actions={<Button onClick={() => { setError(null); save.mutate(); }} loading={save.isPending}>Save changes</Button>} />
      {notice && <p role="status" className="rounded-md bg-blue-50 px-4 py-3 text-[13px] text-info">{notice}</p>}
      {error && <div role="alert" className="rounded-md bg-red-50 px-4 py-3 text-[13px] text-danger"><p className="font-semibold">{error.message}</p>{Object.entries(error.errors || {}).map(([k, m]) => <p key={k}>{k}: {m}</p>)}</div>}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <Card aria-label="Extra sections"><CardHeader title="Extra sections" subtitle="From the published section templates" /><CardBody>
            {conf.length === 0 ? <p className="text-[14px] text-muted">No published templates yet. Create and publish one under Section templates.</p> : (
              <ul className="space-y-3">
                {conf.map((s, i) => (
                  <li key={s.key} className="rounded-md border border-line p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[14px] font-semibold">{s.origTitle} <span className="font-normal text-muted">({s.key}, v{s.version})</span></p>
                      <span className="flex gap-1">
                        <Button variant="tertiary" disabled={i === 0} onClick={() => setSections(moveConfigured(sections, s.key, -1))} aria-label={`Move ${s.origTitle} up`}><Icon name="arrowUp" size={16} /></Button>
                        <Button variant="tertiary" disabled={i === conf.length - 1} onClick={() => setSections(moveConfigured(sections, s.key, 1))} aria-label={`Move ${s.origTitle} down`}><Icon name="arrowDown" size={16} /></Button>
                      </span>
                    </div>
                    <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_1fr_1fr]">
                      <CheckboxField label="Enabled" checked={!!s.enabled} onChange={(e) => setSections(updateSection(sections, s.key, { enabled: e.target.checked }))} />
                      <CheckboxField label="Required" checked={!!s.required} onChange={(e) => setSections(updateSection(sections, s.key, { required: e.target.checked }))} />
                      <TextField label="Display name" value={s.title} onChange={(e) => setSections(updateSection(sections, s.key, { title: e.target.value }))} />
                    </div>
                    <p className="mt-1 flex flex-wrap gap-1 text-[12px] text-muted">Appears on {s.appear_on === "both" ? "daily and weekly reports" : `${s.appear_on} reports`}. {s.covered_by_builtin && <Badge tone="warning">Hidden: a built-in section already covers it</Badge>}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardBody></Card>

          <Card aria-label="PDF layout"><CardHeader title="PDF layout" subtitle="Hide a section from the PDF or change its order. Hiding never deletes data." /><CardBody>
            <ol className="divide-y divide-line">
              {pdfOrder.map((k, i) => (
                <li key={k} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                  <CheckboxField label={`Show ${titleOf(k)}`} checked={!hidden.has(k)} onChange={() => toggleHidden(k)} />
                  <span className="flex gap-1">
                    <Button variant="tertiary" disabled={i === 0} onClick={() => setPdfOrder(movePdfKey(pdfOrder, k, -1))} aria-label={`Move ${titleOf(k)} up in the PDF`}><Icon name="arrowUp" size={16} /></Button>
                    <Button variant="tertiary" disabled={i === pdfOrder.length - 1} onClick={() => setPdfOrder(movePdfKey(pdfOrder, k, 1))} aria-label={`Move ${titleOf(k)} down in the PDF`}><Icon name="arrowDown" size={16} /></Button>
                  </span>
                </li>
              ))}
            </ol>
          </CardBody></Card>
        </div>

        <aside aria-label="Live preview"><Card><CardHeader title="Daily editor preview" subtitle="Sections in the order people will see them" /><CardBody>
          <ol className="space-y-1.5">{preview.map((s, i) => <li key={s.key} className="flex items-center justify-between gap-2 text-[14px]"><span>{i + 1}. {s.title}</span><span className="flex gap-1">{s.source === "builtin" ? <Badge>Built-in</Badge> : <Badge tone="info">Extra</Badge>}{s.required && <Badge tone="danger">Required</Badge>}</span></li>)}</ol>
          <p className="help mt-3">Optional sections start collapsed under "Add section" unless they hold data.</p>
        </CardBody></Card></aside>
      </div>
    </div>
  );
}
