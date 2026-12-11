import { describe, expect, it } from "vitest";
import { answersFromForm, answersToForm, connectionLabel, pickLocalTips } from "./reviewPrompts";

describe("connectionLabel", () => {
  it("reads naturally", () => {
    expect(connectionLabel({ kind: "live", years: 6 })).toBe("Lives here · 6 years");
    expect(connectionLabel({ kind: "live", years: 1 })).toBe("Lives here · 1 year");
    expect(connectionLabel({ kind: "live", years: null })).toBe("Lives here");
    expect(connectionLabel({ kind: "lived", years: 3 })).toBe("Lived here 3 years");
    expect(connectionLabel({ kind: "lived" })).toBe("Used to live here");
    expect(connectionLabel({ kind: "visited" })).toBe("Visited");
    expect(connectionLabel(null)).toBeNull();
  });
});

describe("review form answers", () => {
  it("round-trips, dropping blanks and years for visitors", () => {
    const form = answersToForm({ answers: { hiddenGem: "Bishop Peak" }, connection: { kind: "live", years: 6 } });
    expect(form.connection).toEqual({ kind: "live", years: "6" });
    expect(answersFromForm({ ...form, answers: { ...form.answers, surprise: "  " } })).toEqual({
      answers: { hiddenGem: "Bishop Peak" },
      connection: { kind: "live", years: 6 },
    });
    expect(answersFromForm({ answers: {}, connection: { kind: "visited", years: "4" } })).toEqual({
      answers: null,
      connection: { kind: "visited", years: null },
    });
    expect(answersFromForm({ answers: {}, connection: { kind: "", years: "" } }).connection).toBeNull();
  });
});

describe("pickLocalTips", () => {
  it("one answer per review, residents first, then most helpful", () => {
    const tips = pickLocalTips([
      { id: "v", answers: { surprise: "Wind" }, connection: { kind: "visited" }, reactions: { helpful: 9 } },
      { id: "n", comment: "fine", answers: null },
      { id: "l1", answers: { goodFor: "Hikers", hiddenGem: "Taco truck" }, connection: { kind: "live" }, reactions: { helpful: 1 } },
      { id: "l2", answers: { surprise: "Fog" }, connection: { kind: "live" }, reactions: { helpful: 4 } },
    ]);
    expect(tips.map((t) => t.review.id)).toEqual(["l2", "l1", "v"]);
    expect(tips[1].answer.text).toBe("Taco truck");
  });
});
