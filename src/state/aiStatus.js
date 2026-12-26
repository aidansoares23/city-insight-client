import api from "@/services/api";

/**
 * Which AI features the server has switched on: `{ ask, summaries }`.
 *
 * Loaded once per page load and shared, so the navbar, Home and Ask make one
 * request between them. The last answer is remembered, so a return visit doesn't
 * flash an Ask link that's switched off. Before the first answer (and if the check
 * fails) both count as on; the server refuses anything that's actually off.
 */
const STORAGE_KEY = "ci_ai_status";
const DEFAULT = Object.freeze({ ask: true, summaries: true });

function remembered() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return { ask: saved?.ask !== false, summaries: saved?.summaries !== false };
  } catch {
    return DEFAULT;
  }
}

let state = remembered();
let requested = false;
const listeners = new Set();

function set(next) {
  state = { ...state, ...next };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage blocked: just don't remember it.
  }
  listeners.forEach((fn) => fn(state));
}

/** The current `{ ask, summaries }`. */
export function getAiStatus() {
  return state;
}

/** Subscribes to changes; the first subscriber triggers the one load. Returns an unsubscribe. */
export function subscribeAiStatus(fn) {
  listeners.add(fn);
  if (!requested) {
    requested = true;
    api
      .get("/ai/status", { background: true })
      .then((res) => set({ ask: res.data?.ask !== false, summaries: res.data?.summaries !== false }))
      .catch(() => {});
  }
  return () => listeners.delete(fn);
}

/** Applies a change the page learned of, e.g. `{ ask: false }` after an AI_DISABLED reply or an admin toggle. */
export function updateAiStatus(patch) {
  set(patch);
}

/** For tests: forget everything, as on a fresh page load. */
export function _resetForTest() {
  state = remembered();
  requested = false;
  listeners.clear();
}
