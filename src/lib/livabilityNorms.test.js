import { describe, expect, it } from "vitest";
import { FIXED_NORMS, reviewShare, scoreCity } from "./livabilityNorms";

describe("scoreCity", () => {
  const typical = { review: 5.6, reviews: 10, safety: 7.6, rent: 2100, income: 97000, aqi: 32, comfy: 264 };

  it("a typical city lands near the real median (61)", () => {
    const { livability } = scoreCity(typical, FIXED_NORMS);
    expect(livability).toBeGreaterThanOrEqual(56);
    expect(livability).toBeLessThanOrEqual(66);
  });

  it("reviews earn their weight: 1/6 of 9/23 at 1, half at 5, nearly all with many", () => {
    expect(reviewShare(0)).toBe(0);
    expect(reviewShare(1)).toBeCloseTo(9 / 23 / 6);
    expect(reviewShare(5)).toBeCloseTo(9 / 23 / 2);
    expect(reviewShare(200)).toBeGreaterThan(0.38);
    const { shares } = scoreCity({ ...typical, reviews: 1 }, FIXED_NORMS);
    expect(shares.review + shares.safety + shares.rent + shares.aqi + shares.climate).toBeCloseTo(1);
  });

  it("more comfortable days score higher", () => {
    const hot = scoreCity({ ...typical, comfy: 150 }, FIXED_NORMS);
    const mild = scoreCity({ ...typical, comfy: 330 }, FIXED_NORMS);
    expect(mild.livability - hot.livability).toBeGreaterThanOrEqual(10);
    expect(mild.climateScore).toBeGreaterThan(90);
  });

  it("a perfect first review nudges the score up; a bad one can't sink it", () => {
    const none = scoreCity({ ...typical, reviews: 0 }, FIXED_NORMS).livability;
    expect(scoreCity({ ...typical, review: 10, reviews: 1 }, FIXED_NORMS).livability).toBeGreaterThanOrEqual(none);
    expect(none - scoreCity({ ...typical, review: 1, reviews: 1 }, FIXED_NORMS).livability).toBeLessThanOrEqual(6);
  });

  it("scores ratings on the 1–10 scale (8 → 78)", () => {
    expect(Math.round(scoreCity({ ...typical, review: 8 }, FIXED_NORMS).reviewScore)).toBe(78);
    expect(scoreCity({ ...typical, review: 10 }, FIXED_NORMS).reviewScore).toBe(100);
    expect(scoreCity({ ...typical, review: 1 }, FIXED_NORMS).reviewScore).toBe(0);
  });

  it("the same rent is more affordable where incomes are higher", () => {
    const low = scoreCity({ ...typical, income: 60000 }, FIXED_NORMS).rentScore;
    const high = scoreCity({ ...typical, income: 150000 }, FIXED_NORMS).rentScore;
    expect(high).toBeGreaterThan(low);
  });
});

describe("v7 fixed scales", () => {
  it("matches the server's FIXED_SCALES (city-insight-server cityStats.js)", () => {
    // Update both together: the server scores cities on these, the calculator explains them.
    expect(FIXED_NORMS).toEqual({
      safety: { min: 0, max: 9 },
      rent: { min: 1300, max: 3400 },
      rentShare: { min: 0.12, max: 0.32 },
      aqi: { min: 20, max: 65 },
      comfy: { min: 140, max: 340 },
    });
  });

  it("scores parts straight off the anchors", () => {
    const r = scoreCity({ review: 5, reviews: 0, safety: 7, rent: 2000, income: 100000, aqi: 30, comfy: 250 });
    expect(r.safetyScore).toBeCloseTo(77.8, 1);
    expect(r.aqiScore).toBeCloseTo(77.8, 1);
    expect(r.rentScore).toBeCloseTo(53.3, 1);
  });
});
