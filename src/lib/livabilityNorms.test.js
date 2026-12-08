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
    expect(norms).toEqual({
      review: { min: 4, max: 7 },
      safety: { min: 1, max: 9 },
      rent: { min: 1200, max: 3000 },
      rentShare: { min: 0.2, max: 0.35 },
      aqi: { min: 5, max: 70 },
      prior: { mean: 5.5, weight: 5 },
    });
  });

  it("keeps the fallback for a missing or empty range (e.g. an older server)", () => {
    const norms = toCalculatorNorms({ reviewOverall: null, aqiValue: { min: 5, max: 5 } });
    expect(norms.review).toEqual(FALLBACK_NORMS.review);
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

  it("the same rent is more affordable where incomes are higher", () => {
    const low = scoreCity({ ...typical, income: 60000 }, FALLBACK_NORMS).rentScore;
    const high = scoreCity({ ...typical, income: 150000 }, FALLBACK_NORMS).rentScore;
    expect(high).toBeGreaterThan(low);
  });
});
