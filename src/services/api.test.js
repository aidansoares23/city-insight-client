import { beforeEach, describe, expect, it, vi } from "vitest";

const setApiStatus = vi.fn();
vi.mock("@/state/apiStatus", () => ({ setApiStatus: (...args) => setApiStatus(...args) }));
const { default: api } = await import("./api");

/** Answers every request with a 429, as the server's rate limiter does. */
const refuse = (config) =>
  Promise.reject(Object.assign(new Error("429"), { config, response: { status: 429, headers: { "retry-after": "60" }, data: {} } }));

describe("rate limit message", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setApiStatus.mockClear();
  });

  it("shows when something the visitor did is refused", async () => {
    await expect(api.get("/cities", { adapter: refuse })).rejects.toThrow("429");
    expect(setApiStatus).toHaveBeenCalledWith(expect.objectContaining({ status: "rate-limited" }));
  });

  it("stays quiet for a background check", async () => {
    await expect(api.get("/ai/status", { adapter: refuse, background: true })).rejects.toThrow("429");
    expect(setApiStatus).not.toHaveBeenCalled();
  });
});
