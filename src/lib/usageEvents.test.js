import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanEvent, EVENTS, setAnalyticsSink, track } from "./usageEvents";

afterEach(() => setAnalyticsSink(null));

describe("cleanEvent", () => {
  it("keeps allowed properties with valid values", () => {
    expect(cleanEvent("city_viewed", { city: "san-luis-obispo-ca" })).toEqual({ city: "san-luis-obispo-ca" });
    expect(cleanEvent("review_submitted", { city: "fresno-ca", is_edit: false })).toEqual({ city: "fresno-ca", is_edit: false });
  });

  it("drops properties the event doesn't list, so free text can't slip through", () => {
    const out = cleanEvent("ask_question_submitted", { question: "where can I afford on $85,000?", email: "a@b.c" });
    expect(out).toEqual({});
    expect(cleanEvent("city_searched", { results: 3, length: 7, q: "san luis" })).toEqual({ results: 3, length: 7 });
  });

  it("drops values of the wrong shape", () => {
    expect(cleanEvent("city_viewed", { city: "Not A Slug!" })).toEqual({});
    expect(cleanEvent("city_viewed", { city: "a".repeat(80) })).toEqual({});
    expect(cleanEvent("city_searched", { results: -1, length: 2.5 })).toEqual({});
    expect(cleanEvent("review_started", { city: "fresno-ca", is_edit: "yes" })).toEqual({ city: "fresno-ca" });
    expect(cleanEvent("city_shared", { city: "fresno-ca", method: "email" })).toEqual({ city: "fresno-ca" });
  });

  it("sorts and de-duplicates compared cities", () => {
    expect(cleanEvent("comparison_completed", { cities: ["ventura-ca", "oxnard-ca", "ventura-ca"], count: 2 })).toEqual({
      cities: "oxnard-ca,ventura-ca",
      count: 2,
    });
  });

  it("is null for unknown events", () => {
    expect(cleanEvent("made_up_event", {})).toBeNull();
    expect(cleanEvent("toString", {})).toBeNull();
  });

  it("only uses known property types", () => {
    const known = ["slug", "slugs", "count", "bool", "method"];
    for (const spec of Object.values(EVENTS)) {
      for (const type of Object.values(spec)) expect(known).toContain(type);
    }
  });
});

describe("track", () => {
  it("sends nothing until a provider is connected", () => {
    const sink = vi.fn();
    track("city_viewed", { city: "fresno-ca" });
    setAnalyticsSink(sink);
    track("city_viewed", { city: "fresno-ca" });
    expect(sink).toHaveBeenCalledTimes(1);
    expect(sink).toHaveBeenCalledWith("city_viewed", { city: "fresno-ca" });
  });

  it("ignores unknown events and never throws when the provider does", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    setAnalyticsSink(() => {
      throw new Error("provider down");
    });
    expect(() => track("city_viewed", { city: "fresno-ca" })).not.toThrow();
    expect(() => track("nope")).not.toThrow();
    warn.mockRestore();
  });
});
