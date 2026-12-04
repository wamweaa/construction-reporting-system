import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import Button from "../components/ui/Button.jsx";
import Card, { CardBody, CardHeader } from "../components/ui/Card.jsx";
import Icon from "../components/ui/Icon.jsx";
import { StatusBadge } from "../components/ui/Badge.jsx";
import { ProgressBar } from "../components/ui/Field.jsx";
import { PageSkeleton } from "../components/ui/Skeleton.jsx";
import ErrorState from "../components/ui/ErrorState.jsx";
import SaveStatus from "../components/report/SaveStatus.jsx";
import SectionShell from "../components/report/SectionShell.jsx";
import SectionPicker from "../components/report/SectionPicker.jsx";
import SectionCompletionIndicator from "../components/report/SectionCompletionIndicator.jsx";
import SummarySection from "../components/report/SummarySection.jsx";
import TableSection from "../components/report/TableSection.jsx";
import FormSection from "../components/report/FormSection.jsx";
import ConfiguredSection from "../components/report/ConfiguredSection.jsx";
import ValidationPanel from "../components/report/ValidationPanel.jsx";
import WorkflowActions from "../components/report/WorkflowActions.jsx";
import PdfActions from "../components/report/PdfActions.jsx";
import PhotoUploader from "../components/report/PhotoUploader.jsx";
import CopyPreviousDayModal from "../components/report/CopyPreviousDayModal.jsx";
import { useEditor, useProgressItems, useWorkflow } from "../api/hooks.js";
import { reports } from "../api/endpoints.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { can } from "../lib/permissions.js";
import { createSaver } from "../lib/saveMachine.js";
import { applyPayloadToDraft, buildSavePayload } from "../lib/payload.js";
import { clearDraft, describeDraft, loadDraft, saveDraft } from "../lib/draftStore.js";
import { useOnlineStatus } from "../hooks/useOnlineStatus.js";
import { groupErrors } from "../lib/errors.js";
import { formatDate, formatDateTime } from "../lib/format.js";
import { issuesBySection, mergeIssues, validateDraft } from "../lib/validation.js";
import { loadMemory, saveMemory } from "../lib/sectionMemory.js";
import {
  canHide, hiddenWithData, initialDraft, isBuiltinForm, isSummary, isTable, mergeCopiedRows, pickerOptions,
  reportCompletion, sectionStatus, visibleSections,
} from "../lib/sections.js";

const HEADER_KEYS = new Set(["report_title", "executive_summary", "day_state", "no_work_reason"]);
const entrySection = (e) => (e.source === "header" ? "summary" : e.key);
const AUTOSAVE_KEY = "crs.autosave";

export default function DailyEditorPage() {
  const rid = Number(useParams().rid);
  const qc = useQueryClient();
  const { data: editor, isLoading, error, refetch } = useEditor(rid);
  const [epoch, setEpoch] = useState(0);
  if (isLoading) return <PageSkeleton />;
  if (error || !editor) return <ErrorState error={error} onRetry={refetch} title="We could not open this report" />;
  const reload = async () => { await qc.invalidateQueries({ queryKey: ["editor", rid] }); await refetch(); setEpoch((e) => e + 1); };
  return <EditorInner key={`${rid}-${epoch}`} rid={rid} editor={editor} reload={reload} />;
}

function EditorInner({ rid, editor, reload }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const report = editor.report;
  const editable = editor.editable;
  const { data: workflow } = useWorkflow(rid);
  const { data: progressItems } = useProgressItems(report.project_id, can(user, "progress.view"));

  // ---- editor state: draft (what the user sees), original (what the server last confirmed), version
  const [sections, setSections] = useState(editor.sections);
  const [draft, setDraftState] = useState(() => initialDraft(editor.sections));
  const [original, setOriginal] = useState(() => initialDraft(editor.sections));
  const [version, setVersion] = useState(report.version);
  const [memory, setMemory] = useState(() => loadMemory(report.project_id));
  const [autosave, setAutosave] = useState(() => { try { return localStorage.getItem(AUTOSAVE_KEY) !== "0"; } catch { return true; } });
  const [saveInfo, setSaveInfo] = useState({ state: "idle", error: null });
  const [copyOpen, setCopyOpen] = useState(false);
  const online = useOnlineStatus();
  // Edits that never reached the server (offline, crash, closed tab) are kept on this device and offered back.
  const [restoreOffer, setRestoreOffer] = useState(() => {
    if (!editor.editable) return null;
    const entry = loadDraft(rid);
    return entry ? { entry, info: describeDraft(entry, report.version) } : null;
  });

  const live = useRef({});
  live.current = { sections, draft, original, version, autosave };
  const draftRef = useRef(draft);

  const validation = useMemo(() => validateDraft(sections, draft), [sections, draft]);
  const blockedKeys = useMemo(() => new Set(validation.blocking.map((b) => b.sectionKey)), [validation]);
  const blockedRef = useRef(blockedKeys);
  blockedRef.current = blockedKeys;

  // ---- the one save path: diff -> hold back sections with problems -> one atomic PATCH
  const doSave = useCallback(async () => {
    const { sections: secs, original: orig, version: ver } = live.current;
    const full = buildSavePayload({ sections: secs, draft: draftRef.current, original: orig, version: ver });
    if (!full) return null;
    const entries = full.sections.filter((e) => !blockedRef.current.has(entrySection(e)));
    if (!entries.length) return null;
    const res = await reports.saveEditor(rid, { ...full, sections: entries });
    setSections(res.sections);
    setOriginal(initialDraft(res.sections));
    setVersion(res.report.version);
    qc.setQueryData(["editor", rid], res);
    qc.invalidateQueries({ queryKey: ["coverage", report.parent_weekly_id] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    return res;
  }, [rid, qc, report.parent_weekly_id]);

  const saverRef = useRef(null);
  if (!saverRef.current) saverRef.current = createSaver({ save: doSave, onChange: setSaveInfo, debounceMs: 3000 });
  const saver = saverRef.current;

  useEffect(() => {
    const warn = (e) => {
      const st = saver.getState().state;
      if (st === "dirty" || st === "saving" || st === "failed" || st === "conflict") { e.preventDefault(); e.returnValue = ""; }
    };
    const online = () => { if (saver.getState().state === "failed") saver.retry(); };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("online", online);
      if (saver.getState().state === "dirty") saver.flush();   // leaving the page never drops edits
      saver.dispose();
    };
  }, [saver]);

  const change = useCallback((key, value) => {
    const next = { ...draftRef.current, [key]: value };
    draftRef.current = next;
    setDraftState(next);
    if (live.current.autosave !== undefined) saver.markDirty(live.current.autosave);
  }, [saver]);

  // ---- progressive disclosure
  const visible = visibleSections(sections, draft, memory);
  const visibleKeys = visible.map((s) => s.key);
  const options = pickerOptions(sections, draft, visibleKeys);
  const hiddenData = hiddenWithData(sections, draft, memory.hidden);
  const updateMemory = (fn) => setMemory((m) => { const next = fn(m); saveMemory(report.project_id, next); return next; });
  const openSection = (key) => updateMemory((m) => ({ opened: [...new Set([...m.opened, key])], hidden: m.hidden.filter((k) => k !== key) }));
  const hideSection = (key) => updateMemory((m) => ({ opened: m.opened.filter((k) => k !== key), hidden: [...new Set([...m.hidden, key])] }));
  const jump = (item) => {
    const key = item.sectionKey;
    if (!key) return;
    if (!visibleKeys.includes(key)) openSection(key);
    setTimeout(() => { const el = document.getElementById(`section-${key}`); el?.scrollIntoView({ behavior: "smooth", block: "start" }); el?.querySelector("button,input,select,textarea")?.focus({ preventScroll: true }); }, 50);
  };

  // ---- errors: server field errors (from the last failed save) + client checks
  const serverGrouped = useMemo(() => groupErrors(saveInfo.error?.errors), [saveInfo.error]);
  const serverIssues = (key) => {
    if (key !== "summary") return serverGrouped.bySection[key];
    const fields = {};
    for (const k of HEADER_KEYS) if (serverGrouped.bySection[k]?.general?.[0]) fields[k] = serverGrouped.bySection[k].general[0];
    return { rows: {}, fields, general: [] };
  };
  const clientIssues = useMemo(() => issuesBySection(validation), [validation]);
  const completion = reportCompletion(sections, draft);
  const dirtyPayload = buildSavePayload({ sections, draft, original, version });
  const held = dirtyPayload ? dirtyPayload.sections.filter((e) => blockedKeys.has(entrySection(e))).length : 0;
  live.current.pending = dirtyPayload;
  live.current.restoreOffer = restoreOffer;
  const pendingKey = dirtyPayload ? JSON.stringify(dirtyPayload.sections) : "";
  useEffect(() => {
    if (!editable || restoreOffer) return undefined;
    const t = setTimeout(() => saveDraft(rid, dirtyPayload, version), 400);   // cleared automatically once the server confirms
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingKey, editable, restoreOffer, rid, version]);
  useEffect(() => () => { if (!live.current.restoreOffer) saveDraft(rid, live.current.pending, live.current.version); }, [rid]);

  const restore = () => {
    const next = applyPayloadToDraft(live.current.sections, draftRef.current, restoreOffer.entry.payload);
    draftRef.current = next;
    setDraftState(next);
    updateMemory((m) => ({ ...m, opened: [...new Set([...m.opened, ...restoreOffer.info.sections.filter((k) => k !== "summary")])] }));
    setRestoreOffer(null);
    saver.markDirty(live.current.autosave);
    toast.success("Your unsaved changes were restored. Review them and save.");
  };
  const discardStored = () => { clearDraft(rid); setRestoreOffer(null); };

  // ---- workflow guard: submit only a saved, valid report
  const beforeAction = async (action) => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) { toast.error("You are offline. Reconnect to submit or approve."); return false; }
    if (action !== "submit") return true;
    if (validation.blocking.length) { toast.error("Fix the highlighted problems before submitting."); jump(validation.blocking[0]); return false; }
    await saver.flush();
    const st = saver.getState().state;
    if (st === "failed" || st === "conflict") { toast.error("Your changes could not be saved, so the report was not submitted."); return false; }
    return true;
  };

  const copyApply = (map) => {
    let total = 0;
    for (const [key, rows] of Object.entries(map)) {
      const s = sections.find((x) => x.key === key);
      if (!s) continue;
      const merged = mergeCopiedRows(s, draftRef.current[key], rows);
      total += merged.added;
      change(key, merged.rows);
      openSection(key);
    }
    setCopyOpen(false);
    toast.success(total ? `Copied ${total} row${total === 1 ? "" : "s"}. Review them, then save.` : "Everything was already there.");
  };

  const serverMessages = [
    ...(saveInfo.error && saveInfo.state === "failed" && !Object.keys(saveInfo.error.errors || {}).length ? [saveInfo.error.message] : []),
    ...serverGrouped.unmapped.map((u) => u.message),
  ];

  const toggleAutosave = (on) => {
    setAutosave(on);
    try { localStorage.setItem(AUTOSAVE_KEY, on ? "1" : "0"); } catch { /* ignore */ }
    live.current.autosave = on;
  };

  function renderSection(s) {
    const readOnly = !editable || !s.can_edit;
    const issues = mergeIssues(clientIssues[s.key], serverIssues(s.key));
    const props = { disabled: readOnly, issues };
    let body;
    if (isSummary(s)) body = <SummarySection value={draft.summary} onChange={(v) => change("summary", v)} report={report} {...props} />;
    else if (isTable(s)) body = <TableSection section={s} rows={draft[s.key] || []} onChange={(v) => change(s.key, v)} progressItems={progressItems} {...props} />;
    else if (isBuiltinForm(s)) body = <FormSection section={s} rows={draft[s.key] || []} onChange={(v) => change(s.key, v)} {...props} />;
    else body = <ConfiguredSection section={s} value={draft[s.key]} onChange={(v) => change(s.key, v)} {...props} />;
    return (
      <SectionShell key={s.key} section={s} status={sectionStatus(s, draft[s.key])} readOnly={readOnly}
                    readOnlyReason={!editable ? editor.lock_reason : undefined} canHide={canHide(s) && editable}
                    onHide={() => hideSection(s.key)} general={issues.general}>
        {body}
      </SectionShell>
    );
  }

  const saveNow = () => saver.flush();
  const back = async () => { if (saver.getState().state === "dirty") await saver.flush(); nav(report.parent_weekly_id ? `/projects/${report.project_id}/weeks/${report.parent_weekly_id}` : `/projects/${report.project_id}`); };

  return (
    <div className="pb-28 lg:pb-0">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <button type="button" onClick={back} className="mb-1 inline-flex items-center gap-1 text-[13px] font-medium text-secondary hover:text-ink">
            <Icon name="chevronLeft" size={16} />Back to the week
          </button>
          <h1 className="truncate">{formatDate(report.report_date)}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted">
            <span>{report.report_number}</span><StatusBadge status={report.status} />
          </p>
        </div>
        <div className="w-full min-w-[220px] sm:w-72">
          <p className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-muted">Completion</p>
          <ProgressBar percent={completion.percent} label="Report completion" />
          <div className="mt-2 hidden lg:block"><SaveStatus {...saveInfo} offline={!online} onRetry={() => saver.retry()} onReload={reload} onSaveNow={saveNow} /></div>
        </div>
      </header>

      {!editable && (
        <p role="status" className="mb-4 flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-[14px] text-amber-900">
          <Icon name="lock" size={16} />{editor.lock_reason}. {workflow?.available_actions?.includes("reopen") && "A reviewer can reopen it with a reason."}
        </p>
      )}
      {restoreOffer && editable && (
        <div role="alert" className="mb-4 rounded-md border border-blue-300 bg-blue-50 px-4 py-3 text-[14px] text-blue-900">
          <p className="font-semibold">Unsaved changes found on this device</p>
          <p className="mt-1">Sections: {restoreOffer.info.sections.join(", ")} &middot; kept {formatDateTime(restoreOffer.info.savedAt)}. {restoreOffer.info.conflict
            ? "This report was changed on the server after that, so restoring will replace those sections with this device's version."
            : "They were never saved to the server."}</p>
          <div className="mt-2 flex flex-wrap gap-2"><Button onClick={restore}>Restore my changes</Button><Button variant="secondary" onClick={discardStored}>Discard them</Button></div>
        </div>
      )}
      {editable && report.return_reason && (
        <div role="status" className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-[14px] text-amber-900">
          <p className="font-semibold">Corrections requested</p>
          <p>{report.return_reason}</p>
          {report.return_section && <button type="button" className="mt-1 text-[13px] font-semibold underline" onClick={() => jump({ sectionKey: report.return_section })}>Go to {report.return_section.replace(/_/g, " ")}</button>}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          {editable && (
            <div className="flex flex-wrap items-center gap-2">
              <SectionPicker options={options} onPick={openSection} />
              <Button variant="secondary" onClick={() => setCopyOpen(true)}><Icon name="copy" size={16} />Copy previous day</Button>
            </div>
          )}
          {hiddenData.length > 0 && (
            <p role="status" className="rounded-md bg-blue-50 px-3 py-2 text-[13px] text-info">
              Hidden sections that still hold saved data: {hiddenData.join(", ")}. Use "Add section" to bring them back.
            </p>
          )}
          {visible.map(renderSection)}
          <Card id="section-photos" aria-label="Photographs" className="scroll-mt-24">
            <CardHeader title="Photographs" subtitle="Added photos are saved straight away." />
            <CardBody><PhotoUploader reportId={rid} editable={editable} /></CardBody>
          </Card>
        </div>

        <aside className="space-y-4" aria-label="Report side panel">
          <Card aria-label="Sections">
            <CardHeader title="Sections" />
            <CardBody>
              <ul className="space-y-2">
                {visible.map((s) => (
                  <li key={s.key} className="flex items-center justify-between gap-2 text-[13px]">
                    <button type="button" onClick={() => jump({ sectionKey: s.key })} className="truncate text-left font-medium hover:underline">{s.title}</button>
                    <SectionCompletionIndicator status={sectionStatus(s, draft[s.key])} />
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
          <ValidationPanel blocking={validation.blocking} warnings={validation.warnings} serverMessages={serverMessages} onJump={jump} />
          {held > 0 && <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-[13px] text-amber-900">{held} section{held === 1 ? " is" : "s are"} not saved yet because of the problems listed above.</p>}
          <Card aria-label="Workflow">
            <CardHeader title="Workflow" />
            <CardBody>
              <WorkflowActions reportId={rid} weeklyId={report.parent_weekly_id} workflow={workflow} beforeAction={beforeAction}
                               sectionOptions={sections.map((s) => ({ key: s.key, title: s.title }))} />
            </CardBody>
          </Card>
          <Card aria-label="PDF">
            <CardHeader title="PDF" />
            <CardBody><PdfActions report={report} /></CardBody>
          </Card>
          {editable && (
            <label className="flex min-h-[44px] items-center gap-3 text-[13px] text-muted">
              <input type="checkbox" checked={autosave} onChange={(e) => toggleAutosave(e.target.checked)} className="h-4 w-4" />
              Save automatically a few seconds after I stop typing
            </label>
          )}
        </aside>
      </div>

      {editable && (
        <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-line bg-white px-3 py-2 lg:hidden">
          <SaveStatus {...saveInfo} offline={!online} onRetry={() => saver.retry()} onReload={reload} />
          <Button onClick={saveNow} disabled={!dirtyPayload} loading={saveInfo.state === "saving"}>Save</Button>
        </div>
      )}
      {editable && (
        <div className="mt-4 hidden justify-end lg:flex"><Button onClick={saveNow} disabled={!dirtyPayload} loading={saveInfo.state === "saving"}>Save now</Button></div>
      )}
      {copyOpen && <CopyPreviousDayModal reportId={rid} onApply={copyApply} onClose={() => setCopyOpen(false)} />}
    </div>
  );
}
