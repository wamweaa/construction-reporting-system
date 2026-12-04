import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Badge from "../components/ui/Badge.jsx";
import { ButtonLink } from "../components/ui/Button.jsx";
import Card from "../components/ui/Card.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import { CardsSkeleton } from "../components/ui/Skeleton.jsx";
import { SelectField, TextField } from "../components/ui/Field.jsx";
import { useProjects } from "../api/hooks.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { can } from "../lib/permissions.js";
import { humanize } from "../lib/format.js";

export default function ProjectsPage() {
  const { user } = useAuth();
  const { data, isLoading, error, refetch } = useProjects();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const list = useMemo(() => (data || []).filter((p) => (!status || p.status === status) &&
    (!q.trim() || `${p.name} ${p.reference} ${p.client || ""} ${p.location || ""}`.toLowerCase().includes(q.trim().toLowerCase()))), [data, q, status]);
  const add = can(user, "project.create") && <ButtonLink to="/projects/new">Create project</ButtonLink>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1>Projects</h1>{add}</div>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
        <TextField label="Search projects" type="search" value={q} onChange={(e) => setQ(e.target.value)} />
        <SelectField label="Status" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All statuses" options={["planning", "active", "on_hold", "completed", "archived"].map((s) => ({ value: s, label: humanize(s) }))} />
      </div>
      {isLoading ? <CardsSkeleton count={6} /> : error ? <ErrorState error={error} onRetry={refetch} /> : (data || []).length === 0 ? (
        <EmptyState title="No projects yet" body={can(user, "project.create") ? "Create your first project to start reporting." : "You have not been added to a project yet."} action={add || undefined} />
      ) : list.length === 0 ? <EmptyState title="No projects match" body="Try a different search or status." /> : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => (
            <li key={p.id}>
              <Link to={`/projects/${p.id}`} className="block h-full">
                <Card as="div" className="h-full p-4 transition-shadow hover:shadow-md">
                  <div className="flex items-start justify-between gap-2"><h3 className="truncate">{p.name}</h3><Badge tone={p.status === "active" ? "success" : "neutral"}>{humanize(p.status)}</Badge></div>
                  <p className="mt-1 text-[13px] text-muted">{p.reference}</p>
                  <p className="mt-3 text-[13px]">{[p.client, p.location].filter(Boolean).join(" - ") || "No client or location set"}</p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
