/**
 * Sends browser errors to the server so they show up in Admin > Overview, instead of
 * only in the visitor's console. Production builds only, at most a few per page load,
 * each distinct error once, and never anything typed by the visitor beyond the
 * error itself: the page path (no query string), the message, the top of the stack
 * and the build.
 */

import { isStaleChunkError } from "./staleChunk";

const ENDPOINT = "/api/client-errors";
const MAX_PER_PAGE_LOAD = 5;

/** Errors that aren't ours or aren't actionable. */
const IGNORED = [
  /ResizeObserver loop/i, // harmless browser warning
  /^Script error\.?$/i, // cross-origin script with no details (extensions, injected scripts)
  /Network Error|Failed to fetch|Load failed|NetworkError/i, // offline or flaky connection; the UI already says so
  /AbortError|The user aborted/i,
  /Request failed with status code/i, // API errors: the server already logs its 5xx, and 4xx are expected answers
];

/** Build id injected by vite.config.js (Vercel commit, or "dev"). */
const BUILD = typeof __BUILD_ID__ === "string" ? __BUILD_ID__ : "unknown";

/**
 * Turns anything thrown into the report body, or null when it should be ignored.
 * Exported for tests.
 */
export function toReport(error, { page = globalThis.location?.pathname ?? "", source = "window" } = {}) {
  const message = String(error?.message ?? error ?? "").trim();
  if (!message || IGNORED.some((re) => re.test(message)) || isStaleChunkError(message)) return null;
  return {
    message: message.slice(0, 300),
    stack: String(error?.stack ?? "").slice(0, 1500) || null,
    page: String(page).split(/[?#]/)[0].slice(0, 200),
    source,
    build: BUILD,
  };
}

/**
 * Creates a reporter with its own per-page-load budget and dedupe set.
 * `send` and `enabled` are injectable for tests.
 */
export function createReporter({ send = postReport, enabled = import.meta.env.PROD } = {}) {
  const seen = new Set();
  let sent = 0;
  return function report(error, options) {
    if (!enabled || sent >= MAX_PER_PAGE_LOAD) return false;
    const body = toReport(error, options);
    if (!body) return false;
    const key = `${body.page}|${body.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    sent += 1;
    send(body);
    return true;
  };
}

/** Fire-and-forget POST; failures are swallowed (reporting must never cause errors). */
function postReport(body) {
  try {
    fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
      body: JSON.stringify(body),
      keepalive: true,
      credentials: "same-origin",
    }).catch(() => {});
  } catch {
    // fetch unavailable or threw synchronously: nothing to do.
  }
}

/** The app-wide reporter. */
export const reportError = createReporter();

/**
 * Listens for uncaught errors and unhandled promise rejections. Errors from scripts on
 * other origins (browser extensions) are skipped.
 */
export function installGlobalErrorReporting(target = globalThis.window) {
  if (!target?.addEventListener) return;
  target.addEventListener("error", (event) => {
    const file = String(event.filename || "");
    if (file && !file.startsWith(target.location?.origin ?? "")) return;
    reportError(event.error ?? event.message, { source: "window" });
  });
  target.addEventListener("unhandledrejection", (event) => {
    reportError(event.reason, { source: "promise" });
  });
}
