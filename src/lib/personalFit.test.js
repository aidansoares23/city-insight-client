import { describe, expect, it } from "vitest";
import { BALANCED, completeWeights, personalScore, sameWeights, withPersonalScores } from "./personalFit";

// Parts and score for San Luis Obispo as the server computed them (v4, local data).
const SLO = { livabilityScore: 72, livabilityParts: { reviews: null, safety: 74, affordability: 68, air: 74, reviewConfidence: 0 } };

describe("personalScore", () => {
  it("balanced weights give back the site score", () => {
    expect(personalScore(SLO.livabilityParts, BALANCED)).toBe(SLO.livabilityScore);
    // Server v5 with 12 reviews (confidence 12/17): reviews take 0.45 × 12/17 of the score.
    const parts = { reviews: 80, safety: 60, affordability: 40, air: 20, reviewConfidence: 12 / 17 };
    const share = 0.45 * (12 / 17);
    const pub = (60 * 0.3 + 40 * 0.15 + 20 * 0.1) / 0.55;
    expect(personalScore(parts, BALANCED)).toBe(Math.round(80 * share + pub * (1 - share)));
  });
  it("one review barely moves it; no confidence field means full weight (old data)", () => {
    const base = { reviews: null, safety: 90, affordability: 90, air: 90, reviewConfidence: 0 };
    expect(personalScore({ ...base, reviews: 0, reviewConfidence: 1 / 6 }, BALANCED)).toBe(Math.round(90 * (1 - 0.075)));
    const { reviewConfidence, ...old } = { ...base, reviews: 0 };
    expect(reviewConfidence).toBe(0);
    expect(personalScore(old, BALANCED)).toBe(Math.round(90 * 0.55));
  });
  it("v6: climate joins the public parts at its weight", () => {
    const parts = { reviews: null, safety: 60, affordability: 40, air: 20, climate: 90, reviewConfidence: 0 };
    expect(personalScore(parts, BALANCED)).toBe(Math.round((60 * 6 + 40 * 3 + 20 * 2 + 90 * 3) / 14));
    expect(personalScore(parts, { ...BALANCED, climate: 0 })).toBe(Math.round((60 * 6 + 40 * 3 + 20 * 2) / 11));
  });
  it("without a climate part, the review share is the same as before climate existed", () => {
    const parts = { reviews: 80, safety: 60, affordability: 40, air: 20, reviewConfidence: 12 / 17 };
    expect(personalScore(parts, BALANCED)).toBe(personalScore({ ...parts, climate: null }, BALANCED));
  });
  it("leaves out missing parts and zero weights", () => {
    expect(personalScore({ reviews: null, safety: 90, affordability: 10, air: 50 }, { reviews: 10, safety: 10, affordability: 0, air: 0 })).toBe(90);
    expect(personalScore({ reviews: null, safety: null, affordability: null, air: null }, BALANCED)).toBeNull();
    expect(personalScore(null, BALANCED)).toBeNull();
  });
});

describe("withPersonalScores", () => {
  it("adds the fit and leaves the site score alone", () => {
    const [c] = withPersonalScores([SLO], { reviews: 0, safety: 10, affordability: 0, air: 0 });
    expect(c.fitScore).toBe(74);
    expect(c.livabilityScore).toBe(72);
    expect(withPersonalScores([SLO], null)[0]).toBe(SLO);
  });
  it("completeWeights gives old saved weights the balanced climate weight", () => {
    expect(completeWeights({ reviews: 5, safety: 5, affordability: 5, air: 5 })).toEqual({
      reviews: 5, safety: 5, affordability: 5, air: 5, climate: BALANCED.climate,
    });
    expect(completeWeights(null)).toBeNull();
    expect(completeWeights({ ...BALANCED, safety: "x" })).toBeNull();
  });
  it("sameWeights treats null as balanced", () => {
    expect(sameWeights(null, BALANCED)).toBe(true);
    expect(sameWeights({ ...BALANCED, air: 3 }, BALANCED)).toBe(false);
  });
});
