import { describe, it, expect, vi } from "vitest";
import { createServerWake, isAppResponse } from "./serverWake";

/** A fetch Response stand-in. */
function response(status, type = "application/json") {
  return { status, ok: status < 400, headers: { get: () => type } };
}

/**
 * Builds a wake controller on a virtual clock. `replies` is consumed one per
 * ping: a Response-like object, or an Error to simulate a network failure.
 * Timers run only when the test calls `flushTimers()`.
 */
function setup(replies, overrides = {}) {
  let t = 0;
  const timers = new Map();
  let nextId = 1;
  const statuses = [];
  const fetchImpl = vi.fn(async () => {
    const next = replies.shift();
    if (next instanceof Error) throw next;
    return next ?? response(503, "text/html");
  });

  const wake = createServerWake({
    fetchImpl,
    setStatus: (patch) => statuses.push(patch.status),
    now: () => t,
    sleep: async (ms) => {
      t += ms;
    },
    setTimer: (fn, ms) => {
      const id = nextId++;
      timers.set(id, { fn, at: t + ms });
      return id;
    },
    clearTimer: (id) => timers.delete(id),
    ...overrides,
  });

  return {
    wake,
    fetchImpl,
    statuses,
    advance: (ms) => {
      t += ms;
    },
    flushTimers: () => {
      for (const [id, timer] of [...timers]) {
        if (timer.at <= t) {
          timers.delete(id);
          timer.fn();
        }
      }
    },
  };
}

describe("isAppResponse", () => {
  it("accepts any JSON response that isn't a gateway error", () => {
    expect(isAppResponse(response(200))).toBe(true);
    expect(isAppResponse(response(404))).toBe(true); // older server without /api/health
    expect(isAppResponse(response(401, "application/json; charset=utf-8"))).toBe(true);
  });

  it("rejects gateway errors and non-JSON pages", () => {
    expect(isAppResponse(response(502))).toBe(false);
    expect(isAppResponse(response(503))).toBe(false);
    expect(isAppResponse(response(504))).toBe(false);
    expect(isAppResponse(response(200, "text/html"))).toBe(false); // host "waking up" page
    expect(isAppResponse(null)).toBe(false);
  });
});

describe("createServerWake", () => {
  it("resolves true on the first good ping and shows nothing", async () => {
    const { wake, fetchImpl, statuses } = setup([response(200)]);
    await expect(wake.ensureAwake()).resolves.toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0][0]).toBe("/api/health");
    expect(statuses).toEqual([]);
  });

  it("keeps polling through gateway errors and network failures", async () => {
    const { wake, fetchImpl } = setup([response(503, "text/html"), new Error("offline"), response(200)]);
    await expect(wake.ensureAwake()).resolves.toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("skips the ping when the server answered recently, unless forced", async () => {
    const { wake, fetchImpl } = setup([response(200), response(200)]);
    wake.markContact();
    await wake.ensureAwake();
    expect(fetchImpl).not.toHaveBeenCalled();
    await wake.ensureAwake({ force: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("pings again once the last contact is stale", async () => {
    const { wake, fetchImpl, advance } = setup([response(200)]);
    wake.markContact();
    advance(11 * 60_000);
    await wake.ensureAwake();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("shares one wake between concurrent callers", async () => {
    const { wake, fetchImpl } = setup([response(200)]);
    const [a, b] = await Promise.all([wake.ensureAwake(), wake.ensureAwake()]);
    expect([a, b]).toEqual([true, true]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("gives up after maxWaitMs and reports down", async () => {
    const { wake, statuses } = setup([], { maxWaitMs: 10_000 });
    await expect(wake.ensureAwake()).resolves.toBe(false);
    expect(statuses.at(-1)).toBe("down");
  });

  it("a silent (background) wake that fails shows nothing", async () => {
    const { wake, statuses } = setup([], { maxWaitMs: 10_000 });
    await expect(wake.ensureAwake({ silent: true })).resolves.toBe(false);
    expect(statuses).toEqual([]);
  });

  it("shows 'waking' only after the grace period, then clears it", async () => {
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const { wake, statuses, advance, flushTimers } = setup([], {
      fetchImpl: async () => {
        await gate;
        return response(200);
      },
    });

    const pending = wake.ensureAwake();
    advance(1_000);
    flushTimers();
    expect(statuses).toEqual([]); // still inside the grace period

    advance(1_500);
    flushTimers();
    expect(statuses).toEqual(["waking"]);

    release();
    await pending;
    expect(statuses).toEqual(["waking", "ok"]);
  });

  it("a request during a silent wake turns the notice on", async () => {
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const { wake, statuses, advance, flushTimers } = setup([], {
      fetchImpl: async () => {
        await gate;
        return response(200);
      },
    });

    const pending = wake.ensureAwake({ silent: true });
    advance(3_000);
    flushTimers();
    expect(statuses).toEqual([]); // nobody waiting yet

    const waiting = wake.beforeRequest(); // a page asked for data
    advance(2_000);
    flushTimers();
    expect(statuses).toEqual(["waking"]);

    release();
    await Promise.all([pending, waiting]);
    expect(statuses.at(-1)).toBe("ok");
  });

  it("beforeRequest lets requests through early in a wake and holds them later", async () => {
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const { wake, advance } = setup([], {
      fetchImpl: async () => {
        await gate;
        return response(200);
      },
    });

    wake.ensureAwake({ silent: true });
    await expect(wake.beforeRequest()).resolves.toBeUndefined(); // within holdAfterMs: no wait

    advance(2_000);
    let held = true;
    const later = wake.beforeRequest().then(() => {
      held = false;
    });
    await Promise.resolve();
    expect(held).toBe(true);

    release();
    await later;
    expect(held).toBe(false);
  });

  it("beforeRequest is a no-op when no wake is running", async () => {
    const { wake, fetchImpl } = setup([]);
    await wake.beforeRequest();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("start() pings on boot and re-checks when the tab becomes visible", async () => {
    const listeners = {};
    const target = {
      document: {
        visibilityState: "visible",
        addEventListener: (name, fn) => {
          listeners[name] = fn;
        },
        removeEventListener: vi.fn(),
      },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      setInterval: vi.fn(() => 1),
      clearInterval: vi.fn(),
    };
    const { wake, fetchImpl, advance } = setup([response(200), response(200)]);

    const stop = wake.start({ target });
    await new Promise((resolve) => setTimeout(resolve, 0)); // let the boot wake settle
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    listeners.visibilitychange(); // recent contact: no ping
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    advance(11 * 60_000);
    listeners.visibilitychange(); // back after a long break: ping
    expect(fetchImpl).toHaveBeenCalledTimes(2);

    stop();
    expect(target.clearInterval).toHaveBeenCalledWith(1);
  });
});
