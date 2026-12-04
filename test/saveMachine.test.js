import test from "node:test";
import assert from "node:assert/strict";
import { createSaver } from "../src/lib/saveMachine.js";

function harness(saveImpl) {
  const states = [], timers = [];
  const saver = createSaver({
    save: saveImpl, debounceMs: 3000, onChange: ({ state }) => states.push(state),
    schedule: (fn, ms) => { timers.push({ fn, ms, live: true }); return timers.length - 1; },
    cancel: (id) => { if (timers[id]) timers[id].live = false; },
  });
  const fire = async () => { const t = timers.filter((x) => x.live).pop(); t.live = false; return t.fn(); };
  return { saver, states, timers, fire };
}
const deferred = () => { let res, rej; const p = new Promise((a, b) => { res = a; rej = b; }); return { p, res, rej }; };

test("edits are debounced into one save", async () => {
  let calls = 0;
  const h = harness(async () => { calls++; return { ok: true }; });
  h.saver.markDirty(); h.saver.markDirty(); h.saver.markDirty();
  assert.equal(h.timers.filter((t) => t.live).length, 1);          // earlier timers were cancelled
  assert.equal(h.timers[0].ms, 3000);
  await h.fire();
  assert.equal(calls, 1);
  assert.deepEqual(h.states, ["dirty", "dirty", "dirty", "saving", "saved"]);
});

test("never two saves in flight; edits during a save are saved right after", async () => {
  const d = deferred();
  let calls = 0;
  const h = harness(() => { calls++; return calls === 1 ? d.p : Promise.resolve(null); });
  h.saver.markDirty();
  const first = h.fire();
  await Promise.resolve();
  h.saver.markDirty();                                              // user keeps typing while the request is out
  await h.saver.flush();                                            // even an explicit flush must not overlap
  assert.equal(calls, 1);
  d.res({ ok: 1 });
  await first;
  assert.equal(h.saver.getState().state, "dirty");                  // follow-up save scheduled, not forgotten
  await h.fire();
  assert.equal(calls, 2);
  assert.equal(h.saver.getState().state, "saved");
});

test("a failed save waits for an explicit retry and keeps the error", async () => {
  let fail = true;
  const err = Object.assign(new Error("offline"), { status: 0 });
  const h = harness(async () => { if (fail) throw err; return { ok: 1 }; });
  h.saver.markDirty();
  await h.fire();
  assert.equal(h.saver.getState().state, "failed");
  assert.equal(h.saver.getState().error, err);
  assert.equal(h.timers.filter((t) => t.live).length, 0);          // no automatic hammering
  fail = false;
  await h.saver.retry();
  assert.equal(h.saver.getState().state, "saved");
});

test("a 409 stops autosave: later edits cannot overwrite the other person's work", async () => {
  let calls = 0;
  const h = harness(async () => { calls++; throw Object.assign(new Error("conflict"), { status: 409 }); });
  h.saver.markDirty();
  await h.fire();
  assert.equal(h.saver.getState().state, "conflict");
  h.saver.markDirty();
  assert.equal(h.saver.getState().state, "conflict");
  assert.equal(h.timers.filter((t) => t.live).length, 0);
  await h.saver.retry();
  assert.equal(calls, 1);
  h.saver.reset();                                                  // after the user reloads
  assert.equal(h.saver.getState().state, "idle");
});

test("nothing to send still ends in 'saved'; flush cancels the pending timer", async () => {
  const h = harness(async () => null);
  h.saver.markDirty();
  await h.saver.flush();
  assert.equal(h.saver.getState().state, "saved");
  assert.equal(h.timers.filter((t) => t.live).length, 0);
});

test("manual mode: edits are flagged unsaved but never auto-scheduled", async () => {
  let calls = 0;
  const h = harness(async () => { calls++; return { ok: 1 }; });
  h.saver.markDirty(false);
  assert.equal(h.saver.getState().state, "dirty");
  assert.equal(h.timers.filter((t) => t.live).length, 0);
  await h.saver.flush();
  assert.equal(calls, 1);
  assert.equal(h.saver.getState().state, "saved");
});

test("manual mode: typing during a save leaves it dirty without a timer", async () => {
  const d = deferred();
  const h = harness(() => d.p);
  h.saver.markDirty(false);
  const p = h.saver.flush();
  h.saver.markDirty(false);
  d.res({ ok: 1 });
  await p;
  assert.equal(h.saver.getState().state, "dirty");
  assert.equal(h.timers.filter((t) => t.live).length, 0);
});
