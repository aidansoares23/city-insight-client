import { describe, it, expect } from "vitest";
import { toReport, createReporter, installGlobalErrorReporting } from "./errorReporting";

describe("toReport", () => {
  it("keeps the message, top of the stack, path without query, source and build", () => {
    const err = new Error("boom");
    const r = toReport(err, { page: "/cities/slo?tab=reviews#x", source: "render" });
    expect(r).toMatchObject({ message: "boom", page: "/cities/slo", source: "render" });
    expect(r.stack).toContain("boom");
    expect(typeof r.build).toBe("string");
  });

  it("caps long fields", () => {
    const r = toReport({ message: "m".repeat(1000), stack: "s".repeat(5000) }, { page: "/" });
    expect(r.message).toHaveLength(300);
    expect(r.stack).toHaveLength(1500);
  });

  it("ignores noise: empty, network, extensions, API status errors, stale chunks", () => {
    for (const msg of [
      "",
      "ResizeObserver loop completed with undelivered notifications.",
      "Script error.",
      "Network Error",
      "Failed to fetch",
      "Request failed with status code 404",
      "Failed to fetch dynamically imported module: /assets/x.js",
    ]) {
      expect(toReport(new Error(msg), { page: "/" })).toBeNull();
    }
  });

  it("accepts a plain string", () => {
    expect(toReport("weird", { page: "/" }).message).toBe("weird");
  });
});

describe("createReporter", () => {
  it("does nothing outside production", () => {
    const sent = [];
    const report = createReporter({ send: (b) => sent.push(b), enabled: false });
    expect(report(new Error("x"))).toBe(false);
    expect(sent).toHaveLength(0);
  });

  it("sends each distinct error once and stops after five per page load", () => {
    const sent = [];
    const report = createReporter({ send: (b) => sent.push(b), enabled: true });
    report(new Error("same"), { page: "/a" });
    report(new Error("same"), { page: "/a" });
    expect(sent).toHaveLength(1);
    for (let i = 0; i < 10; i++) report(new Error(`e${i}`), { page: "/a" });
    expect(sent).toHaveLength(5);
  });
});

describe("installGlobalErrorReporting", () => {
  it("skips errors from scripts on other origins", () => {
    const handlers = {};
    const target = { addEventListener: (t, fn) => { handlers[t] = fn; }, location: { origin: "https://site.test" } };
    installGlobalErrorReporting(target);
    expect(Object.keys(handlers).sort()).toEqual(["error", "unhandledrejection"]);
    // Extension script: returns before reporting (no throw, no fetch in tests).
    expect(() => handlers.error({ filename: "chrome-extension://abc/x.js", error: new Error("x") })).not.toThrow();
  });
});
