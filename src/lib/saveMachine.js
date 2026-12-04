// Autosave state machine. Guarantees: never two saves in flight, edits made during a save are saved next,
// a 409 stops autosave (no silent overwrite), failures wait for an explicit retry.
//   idle -> dirty -> saving -> saved | failed | conflict
export function createSaver({ save, onChange = () => {}, debounceMs = 3000, schedule = setTimeout, cancel = clearTimeout }) {
  let state = "idle", error = null, timer = null, inFlight = false, again = false, auto = true;

  const set = (s, e = null) => { state = s; error = e; onChange({ state, error }); };
  const clear = () => { if (timer !== null) { cancel(timer); timer = null; } };

  async function run() {
    timer = null;
    if (inFlight) { again = true; return null; }
    inFlight = true;
    set("saving");
    try {
      const result = await save(); // resolves null when there was nothing to send
      inFlight = false;
      if (again) { again = false; set("dirty"); if (auto) timer = schedule(run, debounceMs); }
      else set("saved");
      return result;
    } catch (e) {
      inFlight = false; again = false;
      set(e && e.status === 409 ? "conflict" : "failed", e);
      return null;
    }
  }

  return {
    getState: () => ({ state, error }),
    // autoSave=false: mark the work as unsaved but wait for an explicit flush() ("Save now")
    markDirty(autoSave = true) {
      if (state === "conflict") return;               // user must reload first
      auto = autoSave;
      if (inFlight) { again = true; return; }
      clear();
      set("dirty");
      if (autoSave) timer = schedule(run, debounceMs);
    },
    flush() { clear(); return run(); },               // "Save now", or before navigating away
    retry() { if (state === "conflict") return Promise.resolve(null); clear(); return run(); },
    reset() { clear(); inFlight = false; again = false; set("idle"); },
    dispose: clear,
    isBusy: () => inFlight,
  };
}

export const SAVE_LABELS = {
  idle: "",
  dirty: "Unsaved changes",
  saving: "Saving...",
  saved: "All changes saved",
  failed: "Save failed",
  conflict: "Changed by someone else",
};
