import { describe, expect, it } from "vitest";
import { FALLBACK_NORMS, reviewShare, scoreCity, toCalculatorNorms } from "./livabilityNorms";

describe("toCalculatorNorms", () => {
  it("maps the server's ranges", () => {
    const norms = toCalculatorNorms({
      reviewOverall: { min: 4, max: 7, count: 9 },
      safetyScore: { min: 1, max: 9 },
      medianRent: { min: 1200, max: 3000 },
      rentToIncome: { min: 0.2, max: 0.35 },
      aqiValue: { min: 5, max: 70 },
      comfortableDays: { min: 140, max: 340 },
      reviewPrior: { mean: 5.5, weight: 5 },
    });
    // reviewOverall is ignored: ratings are scored on their own 1–10 scale.
    expect(norms).toEqual({
      safety: { min: 1, max: 9 },
      rent: { min: 1200, max: 3000 },
      rentShare: { min: 0.2, max: 0.35 },
      aqi: { min: 5, max: 70 },
      comfy: { min: 140, max: 340 },
    });
  });

  it("keeps the fallback for a missing or empty range (e.g. an older server)", () => {
    const norms = toCalculatorNorms({ reviewOverall: null, aqiValue: { min: 5, max: 5 } });
    expect(norms.aqi).toEqual(FALLBACK_NORMS.aqi);
    expect(norms.rentShare).toEqual(FALLBACK_NORMS.rentShare);
    expect(norms.comfy).toEqual(FALLBACK_NORMS.comfy);
  });
});

describe("scoreCity", () => {
  const typical = { review: 5.6, reviews: 10, safety: 7.6, rent: 2100, income: 97000, aqi: 32, comfy: 264 };

  it("a typical city lands near the real median (61)", () => {
    const { livability } = scoreCity(typical, FALLBACK_NORMS);
    expect(livability).toBeGreaterThanOrEqual(56);
    expect(livability).toBeLessThanOrEqual(66);
  });

  it("reviews earn their weight: 1/6 of 9/23 at 1, half at 5, nearly all with many", () => {
    expect(reviewShare(0)).toBe(0);
    expect(reviewShare(1)).toBeCloseTo(9 / 23 / 6);
    expect(reviewShare(5)).toBeCloseTo(9 / 23 / 2);
    expect(reviewShare(200)).toBeGreaterThan(0.38);
    const { shares } = scoreCity({ ...typical, reviews: 1 }, FALLBACK_NORMS);
    expect(shares.review + shares.safety + shares.rent + shares.aqi + shares.climate).toBeCloseTo(1);
  });

  it("more comfortable days score higher", () => {
    const hot = scoreCity({ ...typical, comfy: 150 }, FALLBACK_NORMS);
    const mild = scoreCity({ ...typical, comfy: 330 }, FALLBACK_NORMS);
    // Fixed scale: 180 more comfortable days is about half the year, worth ~6 points at a 13% weight.
    expect(mild.livability - hot.livability).toBeGreaterThanOrEqual(5);
    expect(mild.climateScore).toBeGreaterThan(90);
  });

  it("a perfect first review nudges the score up; a bad one can't sink it", () => {
    const none = scoreCity({ ...typical, reviews: 0 }, FALLBACK_NORMS).livability;
    expect(scoreCity({ ...typical, review: 10, reviews: 1 }, FALLBACK_NORMS).livability).toBeGreaterThanOrEqual(none);
    expect(none - scoreCity({ ...typical, review: 1, reviews: 1 }, FALLBACK_NORMS).livability).toBeLessThanOrEqual(6);
  });

  it("scores ratings on the 1–10 scale (8 → 78)", () => {
    expect(Math.round(scoreCity({ ...typical, review: 8 }, FALLBACK_NORMS).reviewScore)).toBe(78);
    expect(scoreCity({ ...typical, review: 10 }, FALLBACK_NORMS).reviewScore).toBe(100);
    expect(scoreCity({ ...typical, review: 1 }, FALLBACK_NORMS).reviewScore).toBe(0);
  });

  it("the same rent is more affordable where incomes are higher", () => {
    const low = scoreCity({ ...typical, income: 60000 }, FALLBACK_NORMS).rentScore;
    const high = scoreCity({ ...typical, income: 150000 }, FALLBACK_NORMS).rentScore;
    expect(high).toBeGreaterThan(low);
  });
});

describe("v7 fixed scales", () => {
  it("uses the fixed anchors whenever the server says so, ignoring its ranges", () => {
    const norms = toCalculatorNorms({ scales: "fixed", safetyScore: { min: 3, max: 9 }, medianRent: { min: 1300, max: 3100 } });
    expect(norms.safety).toEqual({ min: 0, max: 10 });
    expect(norms.rent).toEqual({ min: 1000, max: 3500 });
  });

  it("scores parts straight off the anchors", () => {
    const norms = toCalculatorNorms({ scales: "fixed" });
    const r = scoreCity({ review: 5, reviews: 0, safety: 7, rent: 2000, income: 100000, aqi: 30, comfy: 250 }, norms);
    expect(r.safetyScore).toBe(70);
    expect(r.aqiScore).toBe(70);
    expect(r.rentScore).toBe(65);
  });
});
