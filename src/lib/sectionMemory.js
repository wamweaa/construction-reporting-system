// Remembers, per project, which optional sections the user opened or hid so the next daily report
// opens the way they work. Pure storage helpers; every access is guarded (private mode, quota).
const key = (projectId) => `crs.sections.${projectId}`;

export function loadMemory(projectId, storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(key(projectId));
    const parsed = raw ? JSON.parse(raw) : {};
    return { opened: Array.isArray(parsed.opened) ? parsed.opened : [], hidden: Array.isArray(parsed.hidden) ? parsed.hidden : [] };
  } catch {
    return { opened: [], hidden: [] };
  }
}

export function saveMemory(projectId, memory, storage = globalThis.localStorage) {
  try {
    storage?.setItem(key(projectId), JSON.stringify({ opened: memory.opened, hidden: memory.hidden }));
  } catch {
    /* storage unavailable: the choice just will not be remembered */
  }
}
