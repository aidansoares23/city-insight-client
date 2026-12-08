import { describe, expect, it } from "vitest";
import { toCalculatorNorms } from "./livabilityNorms";

describe("toCalculatorNorms", () => {
  it("maps the server's ranges to the calculator's keys", () => {
    const norms = toCalculatorNorms({
      reviewOverall: { min: 4, max: 7, count: 9 },
      safetyScore: { min: 1, max: 9 },
      medianRent: { min: 1200, max: 3000 },
      aqiValue: { min: 5, max: 70 },
    });
    expect(norms).toEqual({
      review: { min: 4, max: 7 },
      safety: { min: 1, max: 9 },
      rent: { min: 1200, max: 3000 },
      aqi: { min: 5, max: 70 },
    });
  });

  it("keeps the fallback for a missing or empty range", () => {
    const norms = toCalculatorNorms({ reviewOverall: null, aqiValue: { min: 5, max: 5 } });
    expect(norms.review).toEqual({ min: 4.0, max: 7.4 });
    expect(norms.aqi).toEqual({ min: 6, max: 71 });
  });
});
