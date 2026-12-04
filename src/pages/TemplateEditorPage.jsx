import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import Card, { CardBody, CardHeader } from "../components/ui/Card.jsx";
import ConfirmModal from "../components/ui/ConfirmModal.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import Icon from "../components/ui/Icon.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { PageSkeleton } from "../components/ui/Skeleton.jsx";
import { CheckboxField, SelectField, TextArea, TextField } from "../components/ui/Field.jsx";
import ConfiguredSection from "../components/report/ConfiguredSection.jsx";
import { templates } from "../api/endpoints.js";
import { AGGREGATION_MODES, APPEAR_ON, BUILTIN_KEYS, DISPLAY_TYPES, FIELD_TYPES, blankField, blankTemplate, fromServer, moveField, previewSection, slugify, toPayload, validateTemplate } from "../lib/templates.js";
import { humanize } from "../lib/format.js";
import { normalizeError } from "../lib/errors.js";

export default function TemplateEditorPage() {
  const idParam = useParams().id;
  const isNew = idParam === "new";
  const id = isNew ? null : Number(idParam);
  const server = useQuery({ queryKey: ["template", id], queryFn: () => templates.get(id), enabled: !isNew });
  const versions = useQuery({ queryKey: ["template-versions", id], queryFn: () => templates.versions(id), enabled: !isNew });
  if (!isNew && server.isLoading) return <PageSkeleton />;
  if (!isNew && (server.error || !server.data)) return <ErrorState error={server.error} onRetry={server.refetch} title="We could not open this template" />;
  return <TemplateEditor key={isNew ? "new" : `${server.data.id}-${server.data.version}-${server.data.status}`} isNew={isNew} serverData={server.data} versions={versions.data} />;
}

function TemplateEditor({ isNew, serverData, versions }) {
  const nav = useNavigate();
  const qc = useQueryClient();
  const [t, setT] = useState(() => (serverData ? fromServer(serverData) : blankTemplate()));
  const [errors, setErrors] = useState({ fields: {} });
  const [serverError, setServerError] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [previewValues, setPreviewValues] = useState({});

  const refresh = (tpl) => { qc.invalidateQueries({ queryKey: ["templates"] }); qc.invalidateQueries({ queryKey: ["template", tpl.id] }); qc.invalidateQueries({ queryKey: ["template-versions", tpl.id] }); };
  const save = useMutation({
    mutationFn: () => (t.id ? templates.update(t.id, toPayload(t)) : templates.create(toPayload(t))),
    onSuccess: (tpl) => { toast.success(t.id && t.status === "published" ? `Saved as version ${tpl.version}. Weeks already started keep their version.` : "Saved"); refresh(tpl); if (!t.id) nav(`/admin/templates/${tpl.id}`, { replace: true }); },
    onError: (e) => setServerError(normalizeError(e)),
  });
  const lifecycle = useMutation({
    mutationFn: (action) => templates[action](t.id),
    onSuccess: (tpl) => { toast.success(`Template ${tpl.status}`); refresh(tpl); setConfirm(null); },
    onError: (e) => { setServerError(normalizeError(e)); setConfirm(null); },
  });

  const locked = t.status === "archived";
  const set = (patch) => setT({ ...t, ...patch });
  const setField = (i, patch) => setT({ ...t, fields: t.fields.map((f, idx) => (idx === i ? { ...f, ...patch } : f)) });
  const onLabel = (i, label) => { const f = t.fields[i]; setField(i, { label, ...(f.keyTouched ? {} : { key: slugify(label) }) }); };
  const submit = () => { const v = validateTemplate(t); setErrors(v.errors); setServerError(null); if (v.ok) save.mutate(); };
  const optionTypes = ["dropdown", "multi_select"];

  return (
    <div className="space-y-4">
      <PageHeader title={isNew ? "New section template" : t.title || "Section template"} crumbs={[{ label: "Section templates", to: "/admin/templates" }]}
                  subtitle={!isNew ? `Version ${t.version ?? 1} - ${humanize(t.status)}` : "Define the fields once, then switch the section on per project."}
                  actions={!locked && <Button onClick={submit} loading={save.isPending}>{t.status === "published" ? "Save as new version" : "Save"}</Button>} />
      {t.status === "published" && <p role="status" className="rounded-md bg-blue-50 px-4 py-3 text-[13px] text-info">This template is published. Changing its fields creates a new version; weeks that already started keep the version they froze.</p>}
      {locked && <p role="status" className="flex items-center gap-2 rounded-md bg-slate-100 px-4 py-3 text-[13px]"><Icon name="lock" size={14} />Archived templates cannot be edited. They are no longer offered to new weeks.</p>}
      {serverError && <div role="alert" className="rounded-md bg-red-50 px-4 py-3 text-[13px] text-danger"><p className="font-semibold">{serverError.message}</p>{Object.entries(serverError.errors || {}).map(([k, m]) => <p key={k}>{k}: {m}</p>)}</div>}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4">
          <Card aria-label="Template details"><CardHeader title="Details" /><CardBody className="grid gap-3 sm:grid-cols-2">
            <TextField label="Title" required value={t.title} disabled={locked} onChange={(e) => set({ title: e.target.value, ...(!t.id && !t.keyTouched ? { key: slugify(e.target.value) } : {}) })} error={errors.title} />
            <TextField label="Key" required value={t.key} disabled={locked || !!t.id} onChange={(e) => set({ key: e.target.value, keyTouched: true })} error={errors.key} help={t.id ? "The key cannot change after creation." : "Used internally; letters, digits and underscores."} />
            <div className="sm:col-span-2"><TextArea label="Description" rows={2} value={t.description} disabled={locked} onChange={(e) => set({ description: e.target.value })} /></div>
            <SelectField label="Appears on" value={t.appear_on} disabled={locked} onChange={(e) => set({ appear_on: e.target.value })} options={APPEAR_ON.map(([value, label]) => ({ value, label }))} />
            <SelectField label="Layout" value={t.display_type} disabled={locked} onChange={(e) => set({ display_type: e.target.value })} options={DISPLAY_TYPES.map(([value, label]) => ({ value, label }))} />
            <SelectField label="Weekly aggregation" value={t.aggregation_mode} disabled={locked} onChange={(e) => set({ aggregation_mode: e.target.value })} options={AGGREGATION_MODES.map((m) => ({ value: m, label: humanize(m) }))} />
            <SelectField label="Already covered by a built-in section?" value={t.covers_builtin_key} placeholder="No" disabled={locked} onChange={(e) => set({ covers_builtin_key: e.target.value })} options={BUILTIN_KEYS.map((k) => ({ value: k, label: humanize(k) }))} help="If yes, this template is hidden so the data is not shown twice." />
          </CardBody></Card>

          <Card aria-label="Fields"><CardHeader title="Fields" actions={!locked && <Button variant="secondary" onClick={() => set({ fields: [...t.fields, blankField()] })}><Icon name="plus" size={16} />Add field</Button>} />
            <CardBody className="space-y-3">
              {t.fields.map((f, i) => {
                const e = errors.fields?.[i] || {};
                return (
                  <fieldset key={i} disabled={locked} className="rounded-md border border-line p-3" aria-label={`Field ${i + 1}`}>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <TextField label="Label" required value={f.label} onChange={(ev) => onLabel(i, ev.target.value)} error={e.label} />
                      <TextField label="Key" required value={f.key} onChange={(ev) => setField(i, { key: ev.target.value, keyTouched: true })} error={e.key} />
                      <SelectField label="Type" value={f.type} onChange={(ev) => setField(i, { type: ev.target.value })} options={FIELD_TYPES.map(([value, label]) => ({ value, label }))} />
                      <div className="flex items-end"><CheckboxField label="Required" checked={f.required} onChange={(ev) => setField(i, { required: ev.target.checked })} /></div>
                      {optionTypes.includes(f.type) && <div className="sm:col-span-2"><TextArea label="Options (one per line)" rows={3} value={f.optionsText} onChange={(ev) => setField(i, { optionsText: ev.target.value })} error={e.options} /></div>}
                    </div>
                    {!locked && (
                      <div className="mt-2 flex justify-end gap-1">
                        <Button variant="tertiary" disabled={i === 0} onClick={() => set({ fields: moveField(t.fields, i, -1) })} aria-label={`Move field ${i + 1} up`}><Icon name="arrowUp" size={16} /></Button>
                        <Button variant="tertiary" disabled={i === t.fields.length - 1} onClick={() => set({ fields: moveField(t.fields, i, 1) })} aria-label={`Move field ${i + 1} down`}><Icon name="arrowDown" size={16} /></Button>
                        <Button variant="tertiary" onClick={() => set({ fields: t.fields.filter((_, idx) => idx !== i) })} aria-label={`Remove field ${i + 1}`}><Icon name="trash" size={16} />Remove</Button>
                      </div>
                    )}
                  </fieldset>
                );
              })}
              {t.fields.length === 0 && <p className="text-[14px] text-muted">No fields yet.</p>}
            </CardBody>
          </Card>
        </div>

        <aside className="space-y-4" aria-label="Preview and history">
          <Card aria-label="Preview"><CardHeader title="Preview" subtitle="How this section looks in a report" /><CardBody>
            <ConfiguredSection section={previewSection(t)} value={previewValues} onChange={setPreviewValues} disabled={false} issues={undefined} />
          </CardBody></Card>
          {!isNew && (
            <Card aria-label="Lifecycle"><CardHeader title="Publishing" /><CardBody className="space-y-2">
              <p className="text-[13px] text-muted">Only published templates can be switched on for a project.</p>
              {t.status === "draft" && <Button className="w-full" onClick={() => setConfirm("publish")}>Publish</Button>}
              {t.status !== "archived" && <Button variant="secondary" className="w-full" onClick={() => setConfirm("archive")}>Archive</Button>}
            </CardBody></Card>
          )}
          {versions?.length > 0 && (
            <Card aria-label="Version history"><CardHeader title="Versions" /><CardBody><ul className="space-y-1 text-[13px]">{versions.map((v) => <li key={v.version} className="flex items-center justify-between"><span>Version {v.version}</span>{v.is_current ? <Badge tone="success">Current</Badge> : <Badge>Earlier</Badge>}</li>)}</ul></CardBody></Card>
          )}
        </aside>
      </div>
      {confirm && <ConfirmModal title={confirm === "publish" ? "Publish this template?" : "Archive this template?"} confirmLabel={confirm === "publish" ? "Publish" : "Archive"} danger={confirm === "archive"} loading={lifecycle.isPending}
                                body={confirm === "publish" ? "Projects will be able to switch it on for their reports." : "It will no longer be offered to new weeks. Existing weeks keep it."} onConfirm={() => lifecycle.mutate(confirm)} onClose={() => setConfirm(null)} />}
    </div>
  );
}
