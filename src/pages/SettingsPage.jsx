import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import Card, { CardBody, CardHeader } from "../components/ui/Card.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { Skeleton } from "../components/ui/Skeleton.jsx";
import { CheckboxField, TextField } from "../components/ui/Field.jsx";
import { prefs, system, users } from "../api/endpoints.js";
import { tokenStore } from "../api/client.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { can } from "../lib/permissions.js";
import { passwordProblems } from "../lib/password.js";
import { humanize } from "../lib/format.js";
import { normalizeError } from "../lib/errors.js";

function PasswordCard({ user }) {
  const [f, setF] = useState({ current_password: "", new_password: "", confirm: "" }), [error, setError] = useState(null);
  const problems = f.new_password ? passwordProblems(f.new_password, user.email) : [];
  const mismatch = f.confirm && f.confirm !== f.new_password;
  const m = useMutation({
    mutationFn: () => users.changePassword({ current_password: f.current_password, new_password: f.new_password }),
    onSuccess: (tokens) => { tokenStore.set(tokens, !!globalThis.localStorage?.getItem("crs.remember")); toast.success("Password changed. Other devices were signed out."); setF({ current_password: "", new_password: "", confirm: "" }); setError(null); },
    onError: (e) => setError(normalizeError(e)),
  });
  return (
    <Card aria-label="Change password"><CardHeader title="Change password" /><CardBody>
      <form className="grid max-w-md gap-3" onSubmit={(e) => { e.preventDefault(); setError(null); m.mutate(); }}>
        <TextField label="Current password" type="password" autoComplete="current-password" value={f.current_password} onChange={(e) => setF({ ...f, current_password: e.target.value })} error={error?.errors?.current_password} />
        <TextField label="New password" type="password" autoComplete="new-password" value={f.new_password} onChange={(e) => setF({ ...f, new_password: e.target.value })}
                   help={problems.length ? `Needs: ${problems.join(", ").toLowerCase()}` : "At least 10 characters with letters and numbers."} error={error?.errors?.password} />
        <TextField label="Confirm new password" type="password" autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} error={mismatch ? "Does not match" : undefined} />
        {error && !Object.keys(error.errors || {}).length && <p role="alert" className="err">{error.message}</p>}
        <div><Button type="submit" loading={m.isPending} disabled={!f.current_password || !f.new_password || problems.length > 0 || !!mismatch || !f.confirm}>Change password</Button></div>
      </form>
    </CardBody></Card>
  );
}

function PrefsCard() {
  const q = useQuery({ queryKey: ["prefs"], queryFn: prefs.get });
  if (q.isLoading) return <Card aria-label="Notification preferences"><CardHeader title="Notifications" /><CardBody><Skeleton className="h-32" /></CardBody></Card>;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={q.refetch} />;
  return <PrefsForm key={JSON.stringify(q.data)} initial={q.data} />;
}

function PrefsForm({ initial }) {
  const [rows, setRows] = useState(initial);
  const save = useMutation({ mutationFn: () => prefs.save(rows), onSuccess: (d) => { setRows(d); toast.success("Notification settings saved"); }, onError: (e) => toast.error(normalizeError(e).message) });
  const dirty = JSON.stringify(rows) !== JSON.stringify(initial);
  return (
    <Card aria-label="Notification preferences"><CardHeader title="Notifications" subtitle="Choose how you hear about workflow events." actions={<Button onClick={() => save.mutate()} disabled={!dirty} loading={save.isPending}>Save</Button>} />
      <CardBody>
        <table className="w-full text-left text-[14px]">
          <caption className="sr-only">Notification channels by event</caption>
          <thead className="text-[12px] uppercase tracking-wide text-muted"><tr><th scope="col" className="py-2">Event</th><th scope="col" className="py-2">In the app</th><th scope="col" className="py-2">Email</th></tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map((r, i) => (
              <tr key={r.type}>
                <th scope="row" className="py-1 font-medium">{humanize(r.type.replace(/^report_/, "report "))}</th>
                <td><CheckboxField label={<span className="sr-only">{r.type} in the app</span>} checked={r.in_app} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, in_app: e.target.checked } : x)))} /></td>
                <td><CheckboxField label={<span className="sr-only">{r.type} by email</span>} checked={r.email} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, email: e.target.checked } : x)))} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="help mt-2">Email only works if your organisation has configured email delivery.</p>
      </CardBody></Card>
  );
}

function SystemCard() {
  const q = useQuery({ queryKey: ["health"], queryFn: system.health });
  return (
    <Card aria-label="System status"><CardHeader title="System status" actions={<Button variant="secondary" onClick={() => q.refetch()} loading={q.isFetching}>Check now</Button>} /><CardBody>
      {q.isLoading ? <Skeleton className="h-20" /> : q.error ? <ErrorState error={q.error} onRetry={q.refetch} /> : (
        <>
          <p className="mb-2 flex items-center gap-2 text-[14px]">Overall: <Badge tone={q.data.status === "ok" ? "success" : "danger"}>{q.data.status === "ok" ? "Healthy" : "Degraded"}</Badge></p>
          <ul className="grid gap-1 text-[14px] sm:grid-cols-2">{Object.entries(q.data.checks).map(([k, v]) => <li key={k} className="flex items-center justify-between rounded border border-line px-3 py-1.5"><span>{humanize(k)}</span><Badge tone={v === "error" ? "danger" : "success"}>{v === "error" ? "Problem" : v === "ok" ? "OK" : humanize(v)}</Badge></li>)}</ul>
        </>
      )}
    </CardBody></Card>
  );
}

export default function SettingsPage() {
  const { user } = useAuth();
  return (
    <div className="space-y-4">
      <PageHeader title="Settings" subtitle="Your account and notification preferences." />
      <Card aria-label="Profile"><CardHeader title="Profile" /><CardBody>
        <dl className="grid gap-3 sm:grid-cols-3">
          <div><dt className="text-[12px] font-semibold uppercase tracking-wide text-muted">Name</dt><dd>{user.name || "-"}</dd></div>
          <div><dt className="text-[12px] font-semibold uppercase tracking-wide text-muted">Email</dt><dd>{user.email}</dd></div>
          <div><dt className="text-[12px] font-semibold uppercase tracking-wide text-muted">Roles</dt><dd className="flex flex-wrap gap-1">{(user.roles || []).map((r) => <Badge key={r}>{humanize(r)}</Badge>)}</dd></div>
        </dl>
      </CardBody></Card>
      <PasswordCard user={user} />
      <PrefsCard />
      {can(user, "user.manage") && <SystemCard />}
    </div>
  );
}
