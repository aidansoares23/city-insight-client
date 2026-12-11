/**
 * Waits out API restarts and outages without every request failing on its own.
 *
 * The API runs on Render's Starter plan: it doesn't sleep, but it restarts on
 * every deploy (a few seconds to a minute). This module:
 *
 *  - pings `/api/health` as soon as the app loads, whatever route was opened,
 *    so a restarting server is noticed before the page asks for data;
 *  - lets API requests wait for an in-flight wake instead of each one timing
 *    out on its own (see `beforeRequest`, used by the axios interceptor);
 *  - shows the "waking" notice only when something is actually waiting and
 *    only after a short grace period, so a warm server never flashes it;
 *  - re-checks when the tab becomes visible again after a long break, and
 *    sends a light heartbeat while the tab is visible, so a restart during a
 *    visit shows the notice instead of a failed request.
 *
 * Built as a factory with injectable fetch/clock so it can be unit-tested.
 */

/** Statuses a gateway returns while the real server is unreachable or booting. */
export const GATEWAY_STATUSES = new Set([502, 503, 504]);

/**
 * True when a fetch Response came from our API process (so it is awake).
 * Our server always answers JSON; Vercel/Render error and "waking" pages don't.
 * Any JSON status counts (even 404), so this also works against an older
 * server build that predates `/api/health`.
 */
export function isAppResponse(res) {
  if (!res || GATEWAY_STATUSES.has(res.status)) return false;
  const type = res.headers?.get?.("content-type") || "";
  return type.includes("application/json");
}

export function createServerWake({
  healthUrl = "/api/health",
  fetchImpl = (...args) => fetch(...args),
  setStatus = () => {},
  now = () => Date.now(),
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
  pingTimeoutMs = 10_000,
  maxWaitMs = 120_000,
  noticeDelayMs = 2_000,
  holdAfterMs = 1_500,
  staleAfterMs = 10 * 60_000,
} = {}) {
  let lastContactAt = null; // ms timestamp of the last answer from the server
  let inflight = null; // Promise<boolean> while a wake is running
  let wakeStartedAt = 0;
  let noticeTimer = null;
  let noticeShown = false; // we put "waking"/"down" on screen and owe an "ok"

  function showNotice(patch) {
    noticeShown = true;
    setStatus(patch);
  }

  function clearNotice() {
    if (noticeTimer) clearTimer(noticeTimer);
    noticeTimer = null;
    if (noticeShown) {
      noticeShown = false;
      setStatus({ status: "ok", message: "" });
    }
  }

  /** Records that the server just answered. Clears any wake notice. */
  function markContact() {
    lastContactAt = now();
    if (!inflight) clearNotice();
  }

  /** True if the server answered recently enough that it's surely still up. */
  function isLikelyAwake() {
    return lastContactAt != null && now() - lastContactAt < staleAfterMs;
  }

  /** Starts the "waking" notice timer for the current wake, if not already started. */
  function requestNotice() {
    if (!inflight || noticeTimer || noticeShown) return;
    noticeTimer = setTimer(() => {
      noticeTimer = null;
      if (inflight) showNotice({ status: "waking", message: "" });
    }, noticeDelayMs);
  }

  async function ping() {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller ? setTimer(() => controller.abort(), pingTimeoutMs) : null;
    try {
      const res = await fetchImpl(healthUrl, {
        method: "GET",
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal: controller?.signal,
      });
      return isAppResponse(res);
    } catch {
      return false;
    } finally {
      if (timer) clearTimer(timer);
    }
  }

  async function runWake() {
    const start = now();
    let delay = 1_000;

    while (now() - start < maxWaitMs) {
      if (await ping()) {
        lastContactAt = now();
        return true;
      }
      await sleep(delay);
      delay = Math.min(Math.round(delay * 1.6), 5_000);
    }
    return false;
  }

  /**
   * Makes sure the server is awake. Resolves `true` once it answers, `false`
   * after `maxWaitMs`. Concurrent calls share one wake.
   *
   * @param {object} [options]
   * @param {boolean} [options.force] - ping even if we heard from the server recently
   * @param {boolean} [options.silent] - don't show the notice (background checks);
   *   a later non-silent caller can still turn it on
   */
  function ensureAwake({ force = false, silent = false } = {}) {
    if (inflight) {
      if (!silent) requestNotice();
      return inflight;
    }
    if (!force && isLikelyAwake()) return Promise.resolve(true);

    wakeStartedAt = now();
    inflight = runWake().then((ok) => {
      inflight = null;
      if (ok) {
        clearNotice();
      } else {
        if (noticeTimer) clearTimer(noticeTimer);
        noticeTimer = null;
        // Only tell the user if someone was waiting on it.
        if (noticeShown || !silent) {
          showNotice({ status: "down", message: "Couldn't reach the server." });
        }
      }
      return ok;
    });

    if (!silent) requestNotice();
    return inflight;
  }

  /**
   * Called before every API request. Never throws.
   *
   * While a wake is running, a request means someone is waiting, so the notice
   * is allowed to show. Requests are only held once the wake has run longer
   * than `holdAfterMs`: by then the server is clearly asleep, and sending more
   * requests would just pile up timeouts. Before that, requests go out in
   * parallel with the ping so a warm server costs no extra round-trip.
   */
  async function beforeRequest() {
    if (!inflight) return;
    requestNotice();
    if (now() - wakeStartedAt >= holdAfterMs) await inflight;
  }

  /**
   * Boot ping plus visibility/focus/online re-checks and a visible-tab heartbeat.
   * Call once at startup. Returns a function that stops the watchers.
   */
  function start({ heartbeatMs = 5 * 60_000, target = globalThis } = {}) {
    ensureAwake({ silent: true });

    const doc = target.document;
    const isVisible = () => !doc || doc.visibilityState !== "hidden";
    const recheck = () => {
      if (isVisible()) ensureAwake({ silent: true });
    };

    doc?.addEventListener?.("visibilitychange", recheck);
    target.addEventListener?.("focus", recheck);
    target.addEventListener?.("online", recheck);
    const interval = target.setInterval?.(recheck, heartbeatMs);

    return () => {
      doc?.removeEventListener?.("visibilitychange", recheck);
      target.removeEventListener?.("focus", recheck);
      target.removeEventListener?.("online", recheck);
      if (interval != null) target.clearInterval?.(interval);
    };
  }

  return {
    ensureAwake,
    beforeRequest,
    markContact,
    isLikelyAwake,
    start,
    get isWaking() {
      return inflight != null;
    },
  };
}
