import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import Button from "../components/ui/Button.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { PageSkeleton } from "../components/ui/Skeleton.jsx";
import { projectAdmin } from "../api/endpoints.js";
import { useProject } from "../api/hooks.js";
import { LEVELS, ROLES, cellLevel, matrixToRules, rulesToMatrix, setCell } from "../lib/permissionsMatrix.js";
import { normalizeError } from "../lib/errors.js";

export default function PermissionsPage() {
  const pid = Number(useParams().pid);
  const project = useProject(pid);
  const sections = useQuery({ queryKey: ["admin-sections", pid], queryFn: () => projectAdmin.sections(pid) });
  const perms = useQuery({ queryKey: ["section-permissions", pid], queryFn: () => projectAdmin.permissions(pid) });
  if (sections.isLoading || perms.isLoading) return <PageSkeleton />;
  const err = sections.error || perms.error;
  if (err || !sections.data || !perms.data) return <ErrorState error={err} onRetry={() => { sections.refetch(); perms.refetch(); }} />;
  return <PermissionsForm pid={pid} project={project.data} sections={sections.data.sections} rules={perms.data} />;
}

function PermissionsForm({ pid, project, sections, rules }) {
  const qc = useQueryClient();
  const [matrix, setMatrix] = useState(() => rulesToMatrix(rules));
  const [saved, setSaved] = useState(() => rulesToMatrix(rules));
  const [error, setError] = useState(null);
  const save = useMutation({
    mutationFn: () => projectAdmin.savePermissions(pid, matrixToRules(matrix)),
    onSuccess: (r) => { toast.success("Permissions saved"); setError(null); setSaved(rulesToMatrix(r)); qc.setQueryData(["section-permissions", pid], r); },
    onError: (e) => setError(normalizeError(e)),
  });
  const dirty = JSON.stringify(matrix) !== JSON.stringify(saved);
  return (
    <div className="space-y-4">
      <PageHeader title="Section permissions" crumbs={[{ label: "Projects", to: "/projects" }, { label: project?.name || "Project", to: `/projects/${pid}` }]}
                  subtitle="Decide who can see or edit each section. Anything left on Default follows the person's role." actions={<Button onClick={() => { setError(null); save.mutate(); }} disabled={!dirty} loading={save.isPending}>Save permissions</Button>} />
      {error && <div role="alert" className="rounded-md bg-red-50 px-4 py-3 text-[13px] text-danger">{error.message}{Object.entries(error.errors || {}).map(([k, m]) => <p key={k}>{k}: {m}</p>)}</div>}
      <div className="overflow-x-auto rounded-lg border border-line bg-white shadow-card">
        <table className="min-w-full text-left text-[14px]">
          <caption className="sr-only">Section access by role</caption>
          <thead className="bg-canvas text-[12px] uppercase tracking-wide text-muted"><tr><th scope="col" className="px-4 py-2.5">Section</th>{ROLES.map(([k, l]) => <th key={k} scope="col" className="px-4 py-2.5">{l}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {sections.filter((s) => !s.covered_by_builtin && (s.source === "builtin" || s.enabled)).sort((a, b) => a.order - b.order).map((s) => (
              <tr key={s.key}>
                <th scope="row" className="px-4 py-2 font-medium">{s.title}</th>
                {ROLES.map(([role, roleLabel]) => (
                  <td key={role} className="px-4 py-2">
                    <label className="sr-only" htmlFor={`p-${s.key}-${role}`}>{s.title} for {roleLabel}</label>
                    <select id={`p-${s.key}-${role}`} className="input min-w-[8.5rem]" value={cellLevel(matrix, s.key, role)} onChange={(e) => setMatrix(setCell(matrix, s.key, role, e.target.value))}>
                      {LEVELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[12px] text-muted">Administrators always have full access. People without access do not see the section at all; View only shows it read-only.</p>
    </div>
  );
}
