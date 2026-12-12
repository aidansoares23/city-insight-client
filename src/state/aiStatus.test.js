import { beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
vi.mock("@/services/api", () => ({ default: { get: (...args) => get(...args) } }));

const { getAiStatus, subscribeAiStatus, updateAiStatus, _resetForTest } = await import("./aiStatus");

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("aiStatus", () => {
  beforeEach(() => {
    get.mockReset();
    globalThis.localStorage?.clear?.();
    _resetForTest();
  });

  it("counts both features on before the server answers", () => {
    get.mockReturnValue(new Promise(() => {}));
    expect(getAiStatus()).toEqual({ ask: true, summaries: true });
  });

  it("loads once for every subscriber and tells each of them", async () => {
    get.mockResolvedValue({ data: { ask: false, summaries: true } });
    const a = vi.fn();
    const b = vi.fn();
    subscribeAiStatus(a);
    subscribeAiStatus(b);
    await flush();
    expect(get).toHaveBeenCalledTimes(1);
    expect(a).toHaveBeenCalledWith({ ask: false, summaries: true });
    expect(b).toHaveBeenCalledWith({ ask: false, summaries: true });
  });

  it("keeps things on when the check fails", async () => {
    get.mockRejectedValue(new Error("offline"));
    subscribeAiStatus(() => {});
    await flush();
    expect(getAiStatus()).toEqual({ ask: true, summaries: true });
  });

  it("applies a change learned on the page", () => {
    get.mockReturnValue(new Promise(() => {}));
    const fn = vi.fn();
    subscribeAiStatus(fn);
    updateAiStatus({ ask: false });
    expect(getAiStatus().ask).toBe(false);
    expect(fn).toHaveBeenCalledWith({ ask: false, summaries: true });
  });
});
