import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import Button from "../ui/Button.jsx";
import Badge from "../ui/Badge.jsx";
import Icon from "../ui/Icon.jsx";
import Modal from "../ui/Modal.jsx";
import ConfirmModal from "../ui/ConfirmModal.jsx";
import DataList from "../ui/DataList.jsx";
import EmptyState from "../ui/EmptyState.jsx";
import ErrorState from "../ui/ErrorState.jsx";
import Pagination from "../ui/Pagination.jsx";
import { CardsSkeleton } from "../ui/Skeleton.jsx";
import { SelectField, TextArea, TextField, CheckboxField } from "../ui/Field.jsx";
import { registers } from "../../api/endpoints.js";
import { useAuth } from "../../auth/AuthContext.jsx";
import { can } from "../../lib/permissions.js";
import { BADGE_TONES, REGISTERS, emptyForm, label, rowToForm, summaryCards, toPayload, validateForm } from "../../lib/registers.js";
import { formatShort, humanize } from "../../lib/format.js";
import { normalizeError } from "../../lib/errors.js";

const LIMIT = 25;

function RegisterForm({ config, pid, row, onClose }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(row ? rowToForm(config, row) : emptyForm(config));
  const [errors, setErrors] = useState({});
  const linked = config.fields.find((f) => f.type === "link");
  const { data: linkRows } = useQuery({ queryKey: ["register", linked?.linkTo, pid, "all"], enabled: !!linked, queryFn: () => registers.list(pid, linked.linkTo, { limit: 200 }) });
  const m = useMutation({
    mutationFn: () => (row ? registers.update(pid, config.path, row.id, toPayload(config, form, { update: true })) : registers.create(pid, config.path, toPayload(config, form))),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["register", config.path, pid] }); qc.invalidateQueries({ queryKey: ["register-summary", config.path, pid] }); toast.success(row ? "Saved" : "Added"); onClose(); },
    onError: (e) => { const n = normalizeError(e); setErrors(n.errors && Object.keys(n.errors).length ? n.errors : { _form: n.message }); },
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = () => { const v = validateForm(config, form); setErrors(v); if (!Object.keys(v).length) m.mutate(); };
  return (
    <Modal title={`${row ? "Edit" : "New"} ${config.singular}`} onClose={onClose} wide
           footer={<><Button variant="tertiary" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={m.isPending}>{row ? "Save changes" : `Add ${config.singular}`}</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        {config.fields.map((f) => {
          const common = { label: f.label, required: f.required, error: errors[f.key], value: form[f.key], onChange: set(f.key) };
          if (f.type === "textarea") return <div key={f.key} className="sm:col-span-2"><TextArea rows={3} {...common} /></div>;
          if (f.type === "select") return <SelectField key={f.key} {...common} options={f.options.map((o) => ({ value: o, label: label(o) }))} placeholder={f.required ? "Select..." : "Not set"} />;
          if (f.type === "date") return <TextField key={f.key} type="date" {...common} />;
          if (f.type === "link") return <SelectField key={f.key} {...common} placeholder="None" options={(linkRows?.data || []).map((r) => ({ value: r.id, label: `${r.inspection_date ? formatShort(r.inspection_date) + " - " : ""}${r.title}` }))} />;
          return <TextField key={f.key} {...common} maxLength={f.max} />;
        })}
      </div>
      {errors._form && <p role="alert" className="err mt-3">{errors._form}</p>}
    </Modal>
  );
}

export default function RegisterPage({ pid, configKey, embedded = false }) {
  const config = REGISTERS[configKey];
  const { user } = useAuth();
  const qc = useQueryClient();
  const [filters, setFilters] = useState({});
  const [overdue, setOverdue] = useState(false);
  const [q, setQ] = useState("");
  const [offset, setOffset] = useState(0);
  const [editing, setEditing] = useState(null);   // null | "new" | row
  const [deleting, setDeleting] = useState(null);
  const [deleteError, setDeleteError] = useState(null);
  const canEdit = can(user, config.editPermission), canDelete = can(user, config.deletePermission);

  const params = { ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)), ...(overdue ? { overdue: "true" } : {}), ...(q.trim() ? { q: q.trim() } : {}), limit: LIMIT, offset };
  const list = useQuery({ queryKey: ["register", config.path, pid, params], queryFn: () => registers.list(pid, config.path, params) });
  const summary = useQuery({ queryKey: ["register-summary", config.path, pid], queryFn: () => registers.summary(pid, config.path), enabled: !config.noSummary });
  const del = useMutation({
    mutationFn: () => registers.remove(pid, config.path, deleting.id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["register", config.path, pid] }); qc.invalidateQueries({ queryKey: ["register-summary", config.path, pid] }); toast.success("Deleted"); setDeleting(null); },
    onError: (e) => setDeleteError(normalizeError(e).message),
  });

  const columns = config.fields.filter((f) => f.list).map((f, i) => ({
    key: f.key, label: f.label, primary: i === 0,
    render: (r) => (f.badge ? <Badge tone={BADGE_TONES[r[f.key]] || "neutral"}>{label(r[f.key])}</Badge> : f.type === "date" ? (r[f.key] ? formatShort(r[f.key]) : "-") : f.type === "select" ? label(r[f.key]) : (r[f.key] || "-")),
  }));
  const rows = list.data?.data || [];
  const filtered = Object.values(filters).some(Boolean) || overdue || q.trim();
  const newButton = canEdit && <Button onClick={() => setEditing("new")}><Icon name="plus" size={16} />New {config.singular}</Button>;
  const cards = config.noSummary ? [] : summaryCards(config, summary.data);

  return (
    <div className="space-y-4">
      {!embedded && (
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div><h1>{config.title}</h1><p className="mt-1 text-[14px] text-muted">{config.intro}</p></div>
          {newButton}
        </header>
      )}
      {embedded && <div className="flex justify-end">{newButton}</div>}

      {cards.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5" aria-label={`${config.title} summary`}>
          {cards.map((c) => (
            <li key={c.label} className="rounded-lg border border-line bg-white px-4 py-3 shadow-card">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">{c.label}</p>
              <p className={`mt-1 text-[24px] font-bold leading-none ${c.tone === "danger" ? "text-danger" : ""}`}>{c.value}</p>
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {config.fields.some((f) => f.key === "title") && <TextField label="Search" type="search" value={q} onChange={(e) => { setQ(e.target.value); setOffset(0); }} />}
        {config.filters.map((k) => {
          const f = config.fields.find((x) => x.key === k) || { options: [], label: humanize(k) };
          return <SelectField key={k} label={f.label} value={filters[k] || ""} placeholder="All" onChange={(e) => { setFilters({ ...filters, [k]: e.target.value }); setOffset(0); }}
                              options={f.options.map((o) => ({ value: o, label: label(o) }))} />;
        })}
        {config.overdue && <div className="flex items-end"><CheckboxField label="Overdue only" checked={overdue} onChange={(e) => { setOverdue(e.target.checked); setOffset(0); }} /></div>}
      </div>

      {list.isLoading ? <CardsSkeleton count={4} /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : (
        <>
          <DataList columns={columns} rows={rows} caption={config.title}
                    empty={<EmptyState title={filtered ? `No ${config.title.toLowerCase()} match` : `No ${config.title.toLowerCase()} yet`}
                                       body={filtered ? "Try changing or clearing the filters." : config.intro} action={!filtered ? newButton || undefined : undefined} />}
                    actions={(r) => (
                      <>
                        {canEdit && <Button variant="tertiary" onClick={() => setEditing(r)} aria-label={`Edit ${r.title || r.name || config.singular}`}><Icon name="edit" size={16} />Edit</Button>}
                        {canDelete && <Button variant="tertiary" onClick={() => { setDeleteError(null); setDeleting(r); }} aria-label={`Delete ${r.title || r.name || config.singular}`}><Icon name="trash" size={16} />Delete</Button>}
                      </>
                    )} />
          <Pagination total={list.data?.total || 0} limit={LIMIT} offset={offset} onChange={setOffset} />
        </>
      )}

      {editing && <RegisterForm config={config} pid={pid} row={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {deleting && <ConfirmModal title={`Delete this ${config.singular}?`} body="This removes it from the register. The deletion is recorded in the project history." confirmLabel="Delete" danger
                                 loading={del.isPending} error={deleteError} onConfirm={() => del.mutate()} onClose={() => setDeleting(null)} />}
    </div>
  );
}
