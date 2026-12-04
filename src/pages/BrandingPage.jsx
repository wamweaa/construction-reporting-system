import { useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import Button from "../components/ui/Button.jsx";
import Card, { CardBody, CardHeader } from "../components/ui/Card.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import Icon from "../components/ui/Icon.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { PageSkeleton } from "../components/ui/Skeleton.jsx";
import { TextField } from "../components/ui/Field.jsx";
import AuthImage from "../components/report/AuthImage.jsx";
import { projectAdmin } from "../api/endpoints.js";
import { useProject } from "../api/hooks.js";
import { normalizeError } from "../lib/errors.js";

const HEX = /^#[0-9A-Fa-f]{6}$/;

export default function BrandingPage() {
  const pid = Number(useParams().pid);
  const qc = useQueryClient();
  const project = useProject(pid);
  const input = useRef(null);
  const [color, setColor] = useState(null), [error, setError] = useState(null), [logoKey, setLogoKey] = useState(0);
  const done = (msg) => () => { toast.success(msg); setError(null); setLogoKey((k) => k + 1); qc.invalidateQueries({ queryKey: ["project", pid] }); };
  const fail = (e) => setError(normalizeError(e));
  const saveColor = useMutation({ mutationFn: () => projectAdmin.branding(pid, color), onSuccess: done("Colour saved"), onError: fail });
  const upload = useMutation({ mutationFn: (file) => projectAdmin.uploadLogo(pid, file), onSuccess: done("Logo uploaded"), onError: fail });
  const remove = useMutation({ mutationFn: () => projectAdmin.deleteLogo(pid), onSuccess: done("Logo removed"), onError: fail });
  if (project.isLoading) return <PageSkeleton />;
  if (project.error || !project.data) return <ErrorState error={project.error} onRetry={project.refetch} />;
  const p = project.data;
  const c = color ?? p.pdf_theme_color ?? "#243B53";
  return (
    <div className="space-y-4">
      <PageHeader title="PDF branding" crumbs={[{ label: "Projects", to: "/projects" }, { label: p.name, to: `/projects/${pid}` }]} subtitle="The colour and logo used on this project's PDFs and presentations." />
      {error && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-[13px] text-danger">{error.errors?.theme_color || error.errors?.file || error.message}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        <Card aria-label="Colour"><CardHeader title="Theme colour" /><CardBody className="space-y-3">
          <div className="flex items-end gap-3">
            <div><label htmlFor="colour-picker" className="label">Pick</label><input id="colour-picker" type="color" value={HEX.test(c) ? c : "#243B53"} onChange={(e) => setColor(e.target.value.toUpperCase())} className="h-11 w-16 cursor-pointer rounded border border-line" /></div>
            <div className="flex-1"><TextField label="Hex value" value={c} onChange={(e) => setColor(e.target.value)} error={!HEX.test(c) ? "Use a hex colour like #243B53" : undefined} /></div>
          </div>
          <div className="rounded-md px-4 py-3 text-[14px] font-semibold text-white" style={{ background: HEX.test(c) ? c : "#243B53" }}>Preview: headings and table headers use this colour</div>
          <Button onClick={() => saveColor.mutate()} disabled={!HEX.test(c) || c === p.pdf_theme_color} loading={saveColor.isPending}>Save colour</Button>
        </CardBody></Card>
        <Card aria-label="Logo"><CardHeader title="Logo" /><CardBody className="space-y-3">
          {p.has_logo ? <AuthImage key={logoKey} url={projectAdmin.logoUrl(pid)} alt={`${p.name} logo`} className="h-24 max-w-full object-contain" /> : <p className="text-[14px] text-muted">No logo yet. PDFs use the project name only.</p>}
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = ""; }} />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" loading={upload.isPending} onClick={() => input.current?.click()}><Icon name="upload" size={16} />{p.has_logo ? "Replace logo" : "Upload logo"}</Button>
            {p.has_logo && <Button variant="tertiary" loading={remove.isPending} onClick={() => remove.mutate()}><Icon name="trash" size={16} />Remove</Button>}
          </div>
          <p className="help">PNG, JPG or WEBP up to 5 MB. A wide logo on a transparent background works best.</p>
        </CardBody></Card>
      </div>
    </div>
  );
}
