import { describe, expect, it } from "vitest";
import { MAX_TAGS, REVIEW_TAGS, answersFromForm, answersToForm, connectionLabel, pickLocalTips, reviewerLabel } from "./reviewPrompts";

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
      tags: [],
      lifeStage: null,
    });
    expect(answersFromForm({ answers: {}, connection: { kind: "visited", years: "4" } })).toEqual({
      answers: null,
      connection: { kind: "visited", years: null },
      tags: [],
      lifeStage: null,
    });
    expect(answersFromForm({ answers: {}, connection: { kind: "", years: "" } }).connection).toBeNull();
  });
});

describe("review form tags and life stage", () => {
  it("keep known values only, in the list's order, capped", () => {
    const form = answersToForm({ tags: ["foggy", "dragons", "carNeeded"], lifeStage: "family" });
    expect(form.tags).toEqual(["foggy", "carNeeded"]);
    expect(form.lifeStage).toBe("family");
    const out = answersFromForm(form);
    expect(out.tags).toEqual(["carNeeded", "foggy"]);
    expect(out.lifeStage).toBe("family");
    const many = answersFromForm({ tags: REVIEW_TAGS.map((t) => t.key) });
    expect(many.tags).toHaveLength(MAX_TAGS);
    expect(answersToForm({ lifeStage: "wizard" }).lifeStage).toBe("");
  });

  it("reviewerLabel joins connection and life stage", () => {
    expect(reviewerLabel({ connection: { kind: "live", years: 6 }, lifeStage: "family" })).toBe("Lives here · 6 years · Family with kids");
    expect(reviewerLabel({ lifeStage: "retired" })).toBe("Retired");
    expect(reviewerLabel({})).toBeNull();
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
