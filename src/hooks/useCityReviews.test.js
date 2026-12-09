import { describe, it, expect, vi } from "vitest";

vi.mock("@/services/api", () => ({ default: {} }));
vi.mock("@/lib/reactions", () => ({ upsertReaction: vi.fn(), deleteReaction: vi.fn() }));

const { applyReaction, mergeReactionsIntoState, DEFAULT_REVIEW_REACTION } = await import("./useCityReviews");

describe("applyReaction", () => {
  const entry = { reactions: { helpful: 2, agree: 1, disagree: 0 }, myReaction: "agree" };

  it("moves my reaction from one type to another", () => {
    expect(applyReaction(entry, "helpful")).toEqual({
      reactions: { helpful: 3, agree: 0, disagree: 0 },
      myReaction: "helpful",
    });
  });
  it("clears my reaction with null", () => {
    expect(applyReaction(entry, null).reactions.agree).toBe(0);
    expect(applyReaction(entry, null).myReaction).toBeNull();
  });
  it("never goes below zero and doesn't mutate the input", () => {
    const odd = { reactions: { helpful: 0, agree: 0, disagree: 0 }, myReaction: "helpful" };
    expect(applyReaction(odd, null).reactions.helpful).toBe(0);
    expect(entry.reactions.agree).toBe(1);
  });
});

describe("mergeReactionsIntoState", () => {
  it("adds server counts and defaults, keeping earlier entries", () => {
    const prev = { a: { reactions: { helpful: 9, agree: 0, disagree: 0 }, myReaction: null } };
    const next = mergeReactionsIntoState(prev, [
      { id: "b", reactions: { helpful: 1, agree: 0, disagree: 0 }, myReaction: "helpful" },
      { id: "c" },
      { noId: true },
    ]);
    expect(next.a).toBe(prev.a);
    expect(next.b.myReaction).toBe("helpful");
    expect(next.c).toEqual({ reactions: DEFAULT_REVIEW_REACTION.reactions, myReaction: null });
    expect(Object.keys(next)).toEqual(["a", "b", "c"]);
  });
});
