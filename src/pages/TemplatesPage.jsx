import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import Badge from "../components/ui/Badge.jsx";
import { ButtonLink } from "../components/ui/Button.jsx";
import DataList from "../components/ui/DataList.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { CardsSkeleton } from "../components/ui/Skeleton.jsx";
import { SelectField } from "../components/ui/Field.jsx";
import { templates } from "../api/endpoints.js";
import { APPEAR_ON } from "../lib/templates.js";
import { humanize } from "../lib/format.js";

const TONE = { draft: "neutral", published: "success", archived: "warning" };

export default function TemplatesPage() {
  const [status, setStatus] = useState("");
  const q = useQuery({ queryKey: ["templates", status], queryFn: () => templates.list(status ? { status } : undefined) });
  const columns = [
    { key: "title", label: "Template", primary: true, render: (t) => <span><Link to={`/admin/templates/${t.id}`} className="text-info underline">{t.title}</Link><span className="block text-[12px] font-normal text-muted">{t.key}{t.description ? ` - ${t.description}` : ""}</span></span> },
    { key: "version", label: "Version", render: (t) => `v${t.version ?? 1}` },
    { key: "status", label: "Status", render: (t) => <Badge tone={TONE[t.status]}>{humanize(t.status)}</Badge> },
    { key: "appear_on", label: "Appears on", render: (t) => APPEAR_ON.find(([k]) => k === t.appear_on)?.[1] || t.appear_on },
    { key: "display_type", label: "Layout", render: (t) => humanize(t.display_type) },
  ];
  return (
    <div className="space-y-4">
      <PageHeader title="Section templates" subtitle="Reusable sections that projects can switch on for their daily or weekly reports." actions={<ButtonLink to="/admin/templates/new">New template</ButtonLink>} />
      <div className="max-w-xs"><SelectField label="Status" value={status} placeholder="All" onChange={(e) => setStatus(e.target.value)} options={["draft", "published", "archived"].map((s) => ({ value: s, label: humanize(s) }))} /></div>
      {q.isLoading ? <CardsSkeleton count={3} /> : q.error ? <ErrorState error={q.error} onRetry={q.refetch} /> : (
        <DataList columns={columns} rows={q.data} caption="Section templates" empty={<EmptyState title="No templates yet" body="Create a template to add client-specific fields to your reports." action={<ButtonLink to="/admin/templates/new">New template</ButtonLink>} />} />
      )}
    </div>
  );
}
