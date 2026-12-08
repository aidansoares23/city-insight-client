import { describe, expect, it } from "vitest";
import { FALLBACK_NORMS, scoreCity, shrunkRating, toCalculatorNorms } from "./livabilityNorms";

describe("toCalculatorNorms", () => {
  it("maps the server's ranges and review prior", () => {
    const norms = toCalculatorNorms({
      reviewOverall: { min: 4, max: 7, count: 9 },
      safetyScore: { min: 1, max: 9 },
      medianRent: { min: 1200, max: 3000 },
      rentToIncome: { min: 0.2, max: 0.35 },
      aqiValue: { min: 5, max: 70 },
      reviewPrior: { mean: 5.5, weight: 5 },
    });
    // reviewOverall is ignored: ratings are scored on their own 1–10 scale.
    expect(norms).toEqual({
      safety: { min: 1, max: 9 },
      rent: { min: 1200, max: 3000 },
      rentShare: { min: 0.2, max: 0.35 },
      aqi: { min: 5, max: 70 },
      prior: { mean: 5.5, weight: 5 },
    });
  });

  it("keeps the fallback for a missing or empty range (e.g. an older server)", () => {
    const norms = toCalculatorNorms({ reviewOverall: null, aqiValue: { min: 5, max: 5 } });
    expect(norms.aqi).toEqual(FALLBACK_NORMS.aqi);
    expect(norms.rentShare).toEqual(FALLBACK_NORMS.rentShare);
    expect(norms.prior).toEqual(FALLBACK_NORMS.prior);
  });
});

describe("scoreCity", () => {
  const typical = { review: 5.6, reviews: 10, safety: 7.6, rent: 2100, income: 97000, aqi: 32 };

  it("a typical city lands near the real median (61)", () => {
    const { livability } = scoreCity(typical, FALLBACK_NORMS);
    expect(livability).toBeGreaterThanOrEqual(56);
    expect(livability).toBeLessThanOrEqual(66);
  });

  it("fewer reviews pull a high rating toward the site average", () => {
    expect(shrunkRating(8, 1, { mean: 6, weight: 5 })).toBeCloseTo(38 / 6);
    const few = scoreCity({ ...typical, review: 8, reviews: 1 }, FALLBACK_NORMS).reviewScore;
    const many = scoreCity({ ...typical, review: 8, reviews: 200 }, FALLBACK_NORMS).reviewScore;
    expect(few).toBeLessThan(many);
  });

  it("scores ratings on the 1–10 scale like the server's v3 (1 review of 8 → 59)", () => {
    const prior = { mean: 6, weight: 5 };
    const { reviewScore } = scoreCity({ ...typical, review: 8, reviews: 1 }, { ...FALLBACK_NORMS, prior });
    expect(Math.round(reviewScore)).toBe(59);
    expect(scoreCity({ ...typical, review: 10, reviews: 1000 }, FALLBACK_NORMS).reviewScore).toBeGreaterThan(99);
    expect(scoreCity({ ...typical, review: 1, reviews: 1000 }, FALLBACK_NORMS).reviewScore).toBeLessThan(1);
  });

  it("the same rent is more affordable where incomes are higher", () => {
    const low = scoreCity({ ...typical, income: 60000 }, FALLBACK_NORMS).rentScore;
    const high = scoreCity({ ...typical, income: 150000 }, FALLBACK_NORMS).rentScore;
    expect(high).toBeGreaterThan(low);
  });
});
