import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import Button from "../ui/Button.jsx";
import Icon from "../ui/Icon.jsx";
import Modal from "../ui/Modal.jsx";
import { TextField } from "../ui/Field.jsx";
import AuthImage from "./AuthImage.jsx";
import { attachments } from "../../api/endpoints.js";
import { useAttachments } from "../../api/hooks.js";
import { userMessage } from "../../lib/errors.js";
import { useOnlineStatus } from "../../hooks/useOnlineStatus.js";

const MAX_BYTES = 12 * 1024 * 1024;

export default function PhotoUploader({ reportId, editable }) {
  const qc = useQueryClient();
  const { data: photos = [], isLoading } = useAttachments(reportId);
  const input = useRef(null);
  const [caption, setCaption] = useState("");
  const [uploads, setUploads] = useState([]);
  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const online = useOnlineStatus();
  const waiting = useRef([]);           // files chosen while offline; uploaded automatically on reconnect (kept in memory only)
  const [waitingCount, setWaitingCount] = useState(0);

  const patchUpload = (id, patch) => setUploads((u) => u.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  async function handleFiles(fileList, replay = false) {
    const files = [...fileList];
    if (input.current) input.current.value = "";
    if (!replay && typeof navigator !== "undefined" && navigator.onLine === false) {
      waiting.current.push(...files);
      setWaitingCount(waiting.current.length);
      toast("You are offline. These photos will upload when you reconnect. Keep this page open.");
      return;
    }
    for (const file of files) {
      const id = `${file.name}-${Date.now()}-${Math.random()}`;
      if (file.size > MAX_BYTES) { setUploads((u) => [...u, { id, name: file.name, status: "failed", error: "Larger than 12 MB" }]); continue; }
      setUploads((u) => [...u, { id, name: file.name, status: "uploading", progress: 0 }]);
      try {
        await attachments.upload(reportId, file, caption.trim() || undefined, (p) => patchUpload(id, { progress: p }));
        setUploads((u) => u.filter((x) => x.id !== id));
        qc.invalidateQueries({ queryKey: ["attachments", reportId] });
      } catch (e) {
        patchUpload(id, { status: "failed", error: userMessage(e) });
      }
    }
    setCaption("");
  }

  useEffect(() => {
    if (online && waiting.current.length) {
      const files = waiting.current.splice(0);
      setWaitingCount(0);
      handleFiles(files, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);

  async function confirmDelete() {
    try {
      await attachments.remove(deleting.id);
      qc.invalidateQueries({ queryKey: ["attachments", reportId] });
      toast.success("Photo removed");
      setDeleting(null);
    } catch (e) { toast.error(userMessage(e)); }
  }

  return (
    <div className="space-y-3">
      {editable ? (
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[12rem] flex-1"><TextField label="Caption for the next photos (optional)" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={200} /></div>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" id="photo-input" onChange={(e) => handleFiles(e.target.files)} />
          <Button variant="secondary" onClick={() => input.current?.click()}><Icon name="camera" size={16} />Add photos</Button>
        </div>
      ) : <p className="text-[13px] text-muted">Photos are locked with the report.</p>}

      {waitingCount > 0 && <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-[13px] text-amber-900">{waitingCount} photo{waitingCount === 1 ? "" : "s"} waiting for a connection.</p>}
      {uploads.length > 0 && (
        <ul className="space-y-1" aria-live="polite">
          {uploads.map((u) => (
            <li key={u.id} className={`flex items-center justify-between gap-2 rounded-md px-3 py-2 text-[13px] ${u.status === "failed" ? "bg-red-50 text-danger" : "bg-blue-50 text-info"}`}>
              <span className="truncate">{u.name}</span>
              <span>{u.status === "failed" ? u.error : `${u.progress}%`}</span>
              {u.status === "failed" && <button type="button" className="font-semibold underline" onClick={() => setUploads((x) => x.filter((y) => y.id !== u.id))}>Dismiss</button>}
            </li>
          ))}
        </ul>
      )}

      {!isLoading && photos.length === 0 && uploads.length === 0 && <p className="text-[14px] text-muted">No photographs yet.</p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((p) => (
          <li key={p.id} className="overflow-hidden rounded-md border border-line bg-white">
            <button type="button" onClick={() => setViewing(p)} className="block w-full" aria-label={`View photo${p.caption ? `: ${p.caption}` : ""}`}>
              <AuthImage url={p.thumb_url} alt={p.caption || p.filename} className="h-28 w-full object-cover sm:h-32" />
            </button>
            <div className="flex items-center justify-between gap-1 px-2 py-1.5">
              <span className="truncate text-[12px] text-muted">{p.caption || p.filename}</span>
              {editable && (
                <button type="button" onClick={() => setDeleting(p)} aria-label={`Delete photo ${p.caption || p.filename}`}
                        className="grid min-h-[32px] min-w-[32px] place-items-center rounded text-danger hover:bg-red-50"><Icon name="trash" size={14} /></button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {viewing && (
        <Modal title={viewing.caption || viewing.filename} onClose={() => setViewing(null)} wide>
          <AuthImage url={viewing.url} alt={viewing.caption || viewing.filename} className="max-h-[70vh] w-full object-contain" />
          {viewing.location && <p className="mt-2 text-[13px] text-muted">{viewing.location}</p>}
        </Modal>
      )}
      {deleting && (
        <Modal title="Delete this photo?" onClose={() => setDeleting(null)}
               footer={<><Button variant="tertiary" onClick={() => setDeleting(null)}>Keep it</Button><Button variant="danger" onClick={confirmDelete}>Delete</Button></>}>
          <p className="text-[14px]">The photo and its original file will be removed from this report.</p>
        </Modal>
      )}
    </div>
  );
}
