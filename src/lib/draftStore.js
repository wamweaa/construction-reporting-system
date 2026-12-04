// Unsaved-work preservation: the pending save payload (what would be sent) is kept on this device so a
// dropped connection, a crashed tab or a closed browser never loses typing. It is cleared once the server confirms.
const key = (rid) => `crs.draft.${rid}`;

export function saveDraft(rid, payload, baseVersion, storage = globalThis.localStorage) {
  try {
    if (!payload || !payload.sections?.length) { storage?.removeItem(key(rid)); return false; }
    const { version, ...rest } = payload;
    storage?.setItem(key(rid), JSON.stringify({ payload: rest, baseVersion, savedAt: new Date().toISOString() }));
    return true;
  } catch { return false; }          // storage full / blocked: editing still works, just not preserved
}

export function loadDraft(rid, storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(key(rid));
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || !Array.isArray(d.payload?.sections) || !d.payload.sections.length) return null;
    return d;
  } catch { return null; }
}

export function clearDraft(rid, storage = globalThis.localStorage) {
  try { storage?.removeItem(key(rid)); } catch { /* ignore */ }
}

// If the report changed on the server while the draft sat on this device, say so before restoring.
export function describeDraft(entry, serverVersion) {
  const names = [...new Set(entry.payload.sections.map((e) => (e.source === "header" ? "summary" : e.key)))];
  return { sections: names, conflict: entry.baseVersion !== serverVersion, savedAt: entry.savedAt };
}
