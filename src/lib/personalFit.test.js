import { describe, expect, it } from "vitest";
import { BALANCED, personalScore, sameWeights, weightsFromQuiz, withPersonalScores } from "./personalFit";

// Parts and score for San Luis Obispo as the server computed them (v4, local data).
const SLO = { livabilityScore: 72, livabilityParts: { reviews: null, safety: 74, affordability: 68, air: 74 } };

describe("personalScore", () => {
  it("balanced weights give back the site score", () => {
    expect(personalScore(SLO.livabilityParts, BALANCED)).toBe(SLO.livabilityScore);
    const full = { reviews: 80, safety: 60, affordability: 40, air: 20 };
    expect(personalScore(full, BALANCED)).toBe(Math.round(80 * 0.45 + 60 * 0.3 + 40 * 0.15 + 20 * 0.1));
  });
  it("leaves out missing parts and zero weights", () => {
    expect(personalScore({ reviews: null, safety: 90, affordability: 10, air: 50 }, { reviews: 10, safety: 10, affordability: 0, air: 0 })).toBe(90);
    expect(personalScore({ reviews: null, safety: null, affordability: null, air: null }, BALANCED)).toBeNull();
    expect(personalScore(null, BALANCED)).toBeNull();
  });
});

describe("weightsFromQuiz", () => {
  it("maps answers, walkability and cleanliness into reviews", () => {
    expect(weightsFromQuiz({ safety: 10, affordability: 2.5, walkability: 7.5, cleanliness: 5, environment: 0 })).toEqual({
      reviews: 6.5, safety: 10, affordability: 2.5, air: 0,
    });
  });
  it("all-zero answers fall back to balanced", () => {
    expect(weightsFromQuiz({ safety: 0, affordability: 0, walkability: 0, cleanliness: 0, environment: 0 })).toEqual(BALANCED);
  });
});

describe("withPersonalScores", () => {
  it("swaps in the fit and keeps the site score", () => {
    const [c] = withPersonalScores([SLO], { reviews: 0, safety: 10, affordability: 0, air: 0 });
    expect(c.livabilityScore).toBe(74);
    expect(c.balancedLivabilityScore).toBe(72);
    expect(withPersonalScores([SLO], null)[0]).toBe(SLO);
  });
  it("sameWeights treats null as balanced", () => {
    expect(sameWeights(null, BALANCED)).toBe(true);
    expect(sameWeights({ ...BALANCED, air: 3 }, BALANCED)).toBe(false);
  });
});
