import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import ConfirmModal from "../components/ui/ConfirmModal.jsx";
import DataList from "../components/ui/DataList.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import Icon from "../components/ui/Icon.jsx";
import Modal from "../components/ui/Modal.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { CardsSkeleton } from "../components/ui/Skeleton.jsx";
import { SelectField, TextField } from "../components/ui/Field.jsx";
import { members as api, users } from "../api/endpoints.js";
import { useProject } from "../api/hooks.js";
import { humanize } from "../lib/format.js";
import { normalizeError, userMessage } from "../lib/errors.js";

function AddModal({ pid, current, onClose }) {
  const qc = useQueryClient();
  const dir = useQuery({ queryKey: ["directory"], queryFn: users.directory });
  const [uid, setUid] = useState(""), [role, setRole] = useState(""), [error, setError] = useState(null);
  const m = useMutation({ mutationFn: () => api.add(pid, { user_id: Number(uid), ...(role.trim() ? { role: role.trim() } : {}) }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["members", pid] }); toast.success("Member added"); onClose(); }, onError: (e) => setError(normalizeError(e).message) });
  const options = (dir.data || []).filter((u) => !current.some((c) => c.user_id === u.id)).map((u) => ({ value: u.id, label: `${u.name || u.email} (${u.email})` }));
  return (
    <Modal title="Add a member" onClose={onClose} footer={<><Button variant="tertiary" onClick={onClose}>Cancel</Button><Button disabled={!uid} loading={m.isPending} onClick={() => { setError(null); m.mutate(); }}>Add to project</Button></>}>
      {dir.error ? <ErrorState error={dir.error} onRetry={dir.refetch} /> : (
        <div className="space-y-3">
          <SelectField label="Person" required value={uid} placeholder={dir.isLoading ? "Loading..." : options.length ? "Choose a person..." : "Everyone is already a member"} options={options} onChange={(e) => setUid(e.target.value)} />
          <TextField label="Role on this project (optional)" value={role} onChange={(e) => setRole(e.target.value)} help="For example site engineer or client representative. Their account role decides what they can do." />
          {error && <p role="alert" className="err">{error}</p>}
        </div>
      )}
    </Modal>
  );
}

export default function MembersPage() {
  const pid = Number(useParams().pid);
  const qc = useQueryClient();
  const project = useProject(pid);
  const q = useQuery({ queryKey: ["members", pid], queryFn: () => api.list(pid) });
  const [adding, setAdding] = useState(false), [removing, setRemoving] = useState(null), [err, setErr] = useState(null);
  const remove = useMutation({ mutationFn: () => api.remove(pid, removing.user_id), onSuccess: () => { qc.invalidateQueries({ queryKey: ["members", pid] }); toast.success("Removed"); setRemoving(null); }, onError: (e) => setErr(userMessage(e)) });
  const columns = [
    { key: "name", label: "Member", primary: true, render: (m) => <span>{m.name || m.email}<span className="block text-[12px] font-normal text-muted">{m.email}</span></span> },
    { key: "roles", label: "Account roles", render: (m) => <span className="flex flex-wrap gap-1">{m.roles.map((r) => <Badge key={r}>{humanize(r)}</Badge>)}</span> },
    { key: "role_in_project", label: "Role on project", render: (m) => m.role_in_project || "-" },
  ];
  return (
    <div className="space-y-4">
      <PageHeader title="Project members" crumbs={[{ label: "Projects", to: "/projects" }, { label: project.data?.name || "Project", to: `/projects/${pid}` }]}
                  subtitle="Only members (and administrators) can open this project." actions={<Button onClick={() => setAdding(true)}><Icon name="plus" size={16} />Add member</Button>} />
      {q.isLoading ? <CardsSkeleton count={3} /> : q.error ? <ErrorState error={q.error} onRetry={q.refetch} /> : (
        <DataList columns={columns} rows={q.data} rowKey="user_id" caption="Members" empty={<EmptyState title="No members yet" />}
                  actions={(m) => <Button variant="tertiary" onClick={() => { setErr(null); setRemoving(m); }} aria-label={`Remove ${m.email}`}><Icon name="trash" size={16} />Remove</Button>} />
      )}
      {adding && <AddModal pid={pid} current={q.data || []} onClose={() => setAdding(false)} />}
      {removing && <ConfirmModal title="Remove this member?" body={`${removing.name || removing.email} will lose access to the project. Their past reports stay.`} confirmLabel="Remove" danger loading={remove.isPending} error={err} onConfirm={() => remove.mutate()} onClose={() => setRemoving(null)} />}
    </div>
  );
}
