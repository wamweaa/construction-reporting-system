import { useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import Button from "../components/ui/Button.jsx";
import ConfirmModal from "../components/ui/ConfirmModal.jsx";
import DataList from "../components/ui/DataList.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import Icon from "../components/ui/Icon.jsx";
import Modal from "../components/ui/Modal.jsx";
import { CardsSkeleton } from "../components/ui/Skeleton.jsx";
import { TextArea, TextField } from "../components/ui/Field.jsx";
import { documents as api } from "../api/endpoints.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { can } from "../lib/permissions.js";
import { saveBlob } from "../lib/download.js";
import { formatBytes, formatDateTime } from "../lib/format.js";
import { normalizeError, userMessage } from "../lib/errors.js";

const MAX = 25 * 1024 * 1024;

function DocForm({ pid, doc, onClose }) {
  const qc = useQueryClient();
  const input = useRef(null);
  const [file, setFile] = useState(null);
  const [form, setForm] = useState({ title: doc?.title || "", category: doc?.category || "", description: doc?.description || "" });
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const m = useMutation({
    mutationFn: () => {
      if (doc) return api.update(pid, doc.id, { title: form.title.trim(), category: form.category.trim() || null, description: form.description.trim() || null });
      const f = new FormData();
      f.append("file", file);
      for (const [k, v] of Object.entries(form)) if (v.trim()) f.append(k, v.trim());
      return api.upload(pid, f, setProgress);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["documents", pid] }); toast.success(doc ? "Saved" : "Uploaded"); onClose(); },
    onError: (e) => { setProgress(null); setError(normalizeError(e)); },
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const tooBig = file && file.size > MAX;
  return (
    <Modal title={doc ? "Edit document details" : "Upload a document"} onClose={onClose}
           footer={<><Button variant="tertiary" onClick={onClose}>Cancel</Button>
             <Button loading={m.isPending} disabled={(!doc && (!file || tooBig)) || (doc && !form.title.trim())} onClick={() => { setError(null); m.mutate(); }}>{doc ? "Save" : "Upload"}</Button></>}>
      <div className="space-y-3">
        {!doc && (
          <div>
            <input ref={input} type="file" className="sr-only" id="doc-file" onChange={(e) => { const f = e.target.files?.[0]; setFile(f || null); if (f && !form.title) setForm((x) => ({ ...x, title: f.name.replace(/\.[^.]+$/, "") })); }} />
            <Button variant="secondary" onClick={() => input.current?.click()}><Icon name="upload" size={16} />{file ? "Choose another file" : "Choose a file"}</Button>
            {file && <p className="mt-2 text-[13px]">{file.name} - {formatBytes(file.size)}</p>}
            {tooBig && <p role="alert" className="err">This file is larger than 25 MB.</p>}
            <p className="help">PDF, Word, Excel, CSV, images, DWG or ZIP, up to 25 MB.</p>
          </div>
        )}
        <TextField label="Title" required value={form.title} onChange={set("title")} error={error?.errors?.title} />
        <TextField label="Category" value={form.category} onChange={set("category")} help="For example contract, drawing, method statement." />
        <TextArea label="Description" rows={3} value={form.description} onChange={set("description")} />
        {progress !== null && <p aria-live="polite" className="text-[13px] text-info">Uploading... {progress}%</p>}
        {error && !Object.keys(error.errors || {}).length && <p role="alert" className="err">{error.message}</p>}
        {error?.errors?.file && <p role="alert" className="err">{error.errors.file}</p>}
      </div>
    </Modal>
  );
}

export default function DocumentsPage() {
  const pid = Number(useParams().pid);
  const { user } = useAuth();
  const qc = useQueryClient();
  const [q, setQ] = useState(""), [category, setCategory] = useState("");
  const [editing, setEditing] = useState(null), [deleting, setDeleting] = useState(null), [delError, setDelError] = useState(null), [busy, setBusy] = useState(null);
  const canManage = can(user, "document.manage");
  const params = { ...(q.trim() ? { q: q.trim() } : {}), ...(category ? { category } : {}) };
  const list = useQuery({ queryKey: ["documents", pid, params], queryFn: () => api.list(pid, params) });
  const all = useQuery({ queryKey: ["documents", pid, {}], queryFn: () => api.list(pid, {}) });
  const categories = [...new Set((all.data || []).map((d) => d.category).filter(Boolean))].sort();
  const del = useMutation({ mutationFn: () => api.remove(pid, deleting.id), onSuccess: () => { qc.invalidateQueries({ queryKey: ["documents", pid] }); toast.success("Deleted"); setDeleting(null); }, onError: (e) => setDelError(userMessage(e)) });

  async function download(d) {
    setBusy(d.id);
    try { saveBlob(await api.blob(pid, d.id), d.filename); } catch (e) { toast.error(userMessage(e)); } finally { setBusy(null); }
  }
  const upload = canManage && <Button onClick={() => setEditing("new")}><Icon name="upload" size={16} />Upload document</Button>;
  const columns = [
    { key: "title", label: "Title", primary: true, render: (d) => <span>{d.title}{d.description && <span className="block text-[12px] font-normal text-muted">{d.description}</span>}</span> },
    { key: "category", label: "Category", render: (d) => d.category || "-" },
    { key: "filename", label: "File", render: (d) => `${d.filename} (${formatBytes(d.size)})` },
    { key: "created_at", label: "Uploaded", render: (d) => formatDateTime(d.created_at) },
  ];
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3"><div><h1>Documents</h1><p className="mt-1 text-[14px] text-muted">Contracts, drawings and other project files. Access follows project membership.</p></div>{upload}</header>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
        <TextField label="Search documents" type="search" value={q} onChange={(e) => setQ(e.target.value)} />
        <div><label htmlFor="doc-cat" className="label">Category</label>
          <select id="doc-cat" className="input" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
      </div>
      {list.isLoading ? <CardsSkeleton count={4} /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : (
        <DataList columns={columns} rows={list.data} caption="Project documents"
                  empty={<EmptyState title={q || category ? "No documents match" : "No documents yet"} body={q || category ? "Try a different search." : "Upload the first project document."} action={!q && !category ? upload || undefined : undefined} />}
                  actions={(d) => (
                    <>
                      <Button variant="secondary" loading={busy === d.id} onClick={() => download(d)} aria-label={`Download ${d.title}`}><Icon name="download" size={16} />Download</Button>
                      {canManage && <Button variant="tertiary" onClick={() => setEditing(d)} aria-label={`Edit ${d.title}`}><Icon name="edit" size={16} /></Button>}
                      {canManage && <Button variant="tertiary" onClick={() => { setDelError(null); setDeleting(d); }} aria-label={`Delete ${d.title}`}><Icon name="trash" size={16} /></Button>}
                    </>
                  )} />
      )}
      <p className="text-[12px] text-muted">Uploading a file again creates a separate document; version history for documents is not supported.</p>
      {editing && <DocForm pid={pid} doc={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {deleting && <ConfirmModal title="Delete this document?" body={`"${deleting.title}" and its file will be removed.`} confirmLabel="Delete" danger loading={del.isPending} error={delError} onConfirm={() => del.mutate()} onClose={() => setDeleting(null)} />}
    </div>
  );
}
