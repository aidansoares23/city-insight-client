import { describe, it, expect } from "vitest";
import { createNdjsonParser } from "./askStream";

describe("createNdjsonParser", () => {
  it("parses whole lines and keeps a partial line for the next chunk", () => {
    const out = [];
    const p = createNdjsonParser((e) => out.push(e));
    p.push('{"type":"status","text":"Looking up"}\n{"type":"te');
    expect(out).toEqual([{ type: "status", text: "Looking up" }]);
    p.push('xt","text":"Hi"}\n');
    expect(out.at(-1)).toEqual({ type: "text", text: "Hi" });
  });

  it("flushes a final line with no newline and skips bad lines", () => {
    const out = [];
    const p = createNdjsonParser((e) => out.push(e));
    p.push('not json\n{"type":"done"}');
    p.flush();
    expect(out).toEqual([{ type: "done" }]);
  });
});
