import { describe, it, expect } from "vitest";
import { mergeQuestion, parseYears } from "./questions";

describe("parseYears", () => {
  it("reads whole years from 0 to 99, blank as null", () => {
    expect(parseYears("")).toBeNull();
    expect(parseYears("  ")).toBeNull();
    expect(parseYears("0")).toBe(0);
    expect(parseYears(" 12 ")).toBe(12);
    expect(parseYears("99")).toBe(99);
  });

  it("flags anything else as NaN", () => {
    for (const v of ["2.5", "-1", "100", "1e1", "abc", "007"]) expect(parseYears(v)).toBeNaN();
  });
});

describe("mergeQuestion", () => {
  it("replaces a known question and puts a new one first", () => {
    const list = [{ id: "a", text: "old" }, { id: "b" }];
    expect(mergeQuestion(list, { id: "a", text: "new" })).toEqual([{ id: "a", text: "new" }, { id: "b" }]);
    expect(mergeQuestion(list, { id: "c" })[0]).toEqual({ id: "c" });
    expect(mergeQuestion(null, { id: "c" })).toEqual([{ id: "c" }]);
  });
});
