import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import Button from "../components/ui/Button.jsx";
import Badge from "../components/ui/Badge.jsx";
import DataList from "../components/ui/DataList.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import Icon from "../components/ui/Icon.jsx";
import Modal from "../components/ui/Modal.jsx";
import { CardsSkeleton } from "../components/ui/Skeleton.jsx";
import { CheckboxField, TextField } from "../components/ui/Field.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { users as api } from "../api/endpoints.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { useDebounced } from "../hooks/useDebounced.js";
import { passwordProblems } from "../lib/password.js";
import { humanize } from "../lib/format.js";
import { normalizeError } from "../lib/errors.js";

function UserForm({ roles, user, me, onClose }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ email: user?.email || "", name: user?.name || "", password: "", roles: user?.roles || [], is_active: user ? user.is_active : true });
  const [errors, setErrors] = useState({});
  const m = useMutation({
    mutationFn: () => (user ? api.update(user.id, { name: f.name, roles: f.roles, is_active: f.is_active }) : api.create({ email: f.email, name: f.name, password: f.password, roles: f.roles })),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["users"] }); toast.success(user ? "User updated" : "User created"); onClose(); },
    onError: (e) => { const n = normalizeError(e); setErrors(Object.keys(n.errors || {}).length ? n.errors : { _form: n.message }); },
  });
  const problems = user ? [] : passwordProblems(f.password, f.email);
  const submit = () => {
    const v = {};
    if (!user && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) v.email = "Enter a valid email address";
    if (problems.length) v.password = `Needs: ${problems.join(", ").toLowerCase()}`;
    if (!f.roles.length) v.roles = "Choose at least one role";
    setErrors(v);
    if (!Object.keys(v).length) m.mutate();
  };
  const toggle = (r) => setF({ ...f, roles: f.roles.includes(r) ? f.roles.filter((x) => x !== r) : [...f.roles, r] });
  const self = user && me && user.id === me.id;
  return (
    <Modal title={user ? `Edit ${user.name || user.email}` : "New user"} onClose={onClose}
           footer={<><Button variant="tertiary" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={m.isPending}>{user ? "Save" : "Create user"}</Button></>}>
      <div className="space-y-3">
        {!user && <TextField label="Email" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} error={errors.email} />}
        <TextField label="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        {!user && <TextField label="Temporary password" type="password" autoComplete="new-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} error={errors.password}
                             help="At least 10 characters with letters and numbers. They can change it in Settings." />}
        <fieldset>
          <legend className="label">Roles <span className="text-danger" aria-hidden="true">*</span></legend>
          {roles.map((r) => <CheckboxField key={r.name} label={`${humanize(r.name)} - ${r.permissions.length} permissions`} checked={f.roles.includes(r.name)} onChange={() => toggle(r.name)} disabled={self && r.name === "admin"} />)}
          {errors.roles && <p role="alert" className="err">{errors.roles}</p>}
        </fieldset>
        {user && <CheckboxField label="Account is active" checked={f.is_active} disabled={self} onChange={(e) => setF({ ...f, is_active: e.target.checked })} />}
        {self && <p className="help">You cannot deactivate or demote your own account.</p>}
        {errors._form && <p role="alert" className="err">{errors._form}</p>}
      </div>
    </Modal>
  );
}

function ResetModal({ user, onClose }) {
  const [pw, setPw] = useState(""), [error, setError] = useState(null);
  const m = useMutation({ mutationFn: () => api.resetPassword(user.id, pw), onSuccess: () => { toast.success("Password reset. They are signed out everywhere."); onClose(); }, onError: (e) => setError(normalizeError(e).message) });
  const problems = passwordProblems(pw, user.email);
  return (
    <Modal title={`Reset password for ${user.email}`} onClose={onClose} footer={<><Button variant="tertiary" onClick={onClose}>Cancel</Button><Button disabled={problems.length > 0} loading={m.isPending} onClick={() => m.mutate()}>Reset password</Button></>}>
      <TextField label="New temporary password" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} help={problems.length ? `Needs: ${problems.join(", ").toLowerCase()}` : "Looks good."} />
      {error && <p role="alert" className="err">{error}</p>}
    </Modal>
  );
}

export default function UsersPage() {
  const { user: me } = useAuth();
  const [q, setQ] = useState("");
  const term = useDebounced(q, 250);
  const [editing, setEditing] = useState(null), [resetting, setResetting] = useState(null);
  const list = useQuery({ queryKey: ["users", term], queryFn: () => api.list(term) });
  const roles = useQuery({ queryKey: ["roles"], queryFn: api.roles });
  const columns = [
    { key: "name", label: "User", primary: true, render: (u) => <span>{u.name || u.email}<span className="block text-[12px] font-normal text-muted">{u.email}</span></span> },
    { key: "roles", label: "Roles", render: (u) => <span className="flex flex-wrap gap-1">{u.roles.map((r) => <Badge key={r}>{humanize(r)}</Badge>)}</span> },
    { key: "is_active", label: "Status", render: (u) => (u.is_active ? <Badge tone="success">Active</Badge> : <Badge tone="neutral">Deactivated</Badge>) },
  ];
  return (
    <div className="space-y-4">
      <PageHeader title="Users and roles" subtitle="Create accounts, assign roles and reset passwords." actions={<Button onClick={() => setEditing("new")} disabled={!roles.data}><Icon name="plus" size={16} />New user</Button>} />
      <TextField label="Search users" type="search" value={q} onChange={(e) => setQ(e.target.value)} />
      {list.isLoading ? <CardsSkeleton count={4} /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : (
        <DataList columns={columns} rows={list.data} caption="Users" empty={<EmptyState title="No users match" />}
                  actions={(u) => (<><Button variant="tertiary" onClick={() => setEditing(u)} aria-label={`Edit ${u.email}`}><Icon name="edit" size={16} />Edit</Button><Button variant="tertiary" onClick={() => setResetting(u)} aria-label={`Reset password for ${u.email}`}>Reset password</Button></>)} />
      )}
      {roles.data && (
        <section aria-label="Roles" className="rounded-lg border border-line bg-white p-4 shadow-card">
          <h3 className="mb-2">What the roles allow</h3>
          <dl className="grid gap-2 text-[13px] sm:grid-cols-2">{roles.data.map((r) => <div key={r.name}><dt className="font-semibold">{humanize(r.name)}</dt><dd className="text-muted">{r.description} ({r.permissions.length} permissions)</dd></div>)}</dl>
        </section>
      )}
      {editing && roles.data && <UserForm roles={roles.data} user={editing === "new" ? null : editing} me={me} onClose={() => setEditing(null)} />}
      {resetting && <ResetModal user={resetting} onClose={() => setResetting(null)} />}
    </div>
  );
}
