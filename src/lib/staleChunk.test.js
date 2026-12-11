import { describe, expect, it, vi } from "vitest";
import { isStaleChunkError, reloadOnceForStaleChunk } from "./staleChunk";

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
}

describe("isStaleChunkError", () => {
  it("matches each browser's wording", () => {
    expect(isStaleChunkError(new Error("error loading dynamically imported module: https://x/assets/Cities-abc.js"))).toBe(true);
    expect(isStaleChunkError(new TypeError("Failed to fetch dynamically imported module: https://x/a.js"))).toBe(true);
    expect(isStaleChunkError(new TypeError("Importing a module script failed."))).toBe(true);
    expect(isStaleChunkError(new Error("Unable to preload CSS for /assets/a.css"))).toBe(true);
  });

  it("ignores ordinary errors", () => {
    expect(isStaleChunkError(new Error("Cannot read properties of undefined"))).toBe(false);
    expect(isStaleChunkError(null)).toBe(false);
  });
});

describe("reloadOnceForStaleChunk", () => {
  it("reloads, then refuses again within 10 seconds", () => {
    const storage = memoryStorage();
    const location = { reload: vi.fn() };
    expect(reloadOnceForStaleChunk({ storage, location, now: 1_000_000 })).toBe(true);
    expect(reloadOnceForStaleChunk({ storage, location, now: 1_005_000 })).toBe(false);
    expect(reloadOnceForStaleChunk({ storage, location, now: 1_011_000 })).toBe(true);
    expect(location.reload).toHaveBeenCalledTimes(2);
  });
});
