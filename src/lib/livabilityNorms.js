/**
 * The livability calculator's math, mirroring the server's v6 formula
 * (server: src/services/cityStats.js, computeLivabilityFromNorms).
 */

// The ranges every score is measured against. The server refreshes them daily and the
// calculator loads them from /api/livability/norms; these (2026-12-08) are the fallback.
export const FALLBACK_NORMS = {
  safety: { min: 0, max: 9.2 },            // safety score (0–10)
  rent: { min: 1323, max: 3146 },          // median monthly rent in USD
  rentShare: { min: 0.132, max: 0.308 },   // yearly rent ÷ median family income
  aqi: { min: 6, max: 71 },                // EPA Air Quality Index
  comfy: { min: 146, max: 337 },           // comfortable days a year (NOAA normals, 2026-12-09)
};

// The balanced priorities 9/6/3/2/3 (personalFit.js BALANCED) as shares of 1.
export const WEIGHTS = { review: 9 / 23, safety: 6 / 23, rent: 3 / 23, aqi: 2 / 23, climate: 3 / 23 };

/** Maps the server's norms to the calculator's keys, keeping the fallback for anything missing. */
export function toCalculatorNorms(serverNorms) {
  const pick = (range, fallback) =>
    Number.isFinite(range?.min) && Number.isFinite(range?.max) && range.max > range.min
      ? { min: range.min, max: range.max }
      : fallback;
  return {
    safety: pick(serverNorms?.safetyScore, FALLBACK_NORMS.safety),
    rent: pick(serverNorms?.medianRent, FALLBACK_NORMS.rent),
    rentShare: pick(serverNorms?.rentToIncome, FALLBACK_NORMS.rentShare),
    aqi: pick(serverNorms?.aqiValue, FALLBACK_NORMS.aqi),
    comfy: pick(serverNorms?.comfortableDays, FALLBACK_NORMS.comfy),
  };
}

const clamp100 = (n) => Math.max(0, Math.min(100, n));
const rangeScore = (v, { min, max }) => (max > min ? clamp100(((v - min) / (max - min)) * 100) : null);
const rangeScoreInverted = (v, { min, max }) => (max > min ? clamp100(((max - v) / (max - min)) * 100) : null);
/** Ratings are scored on their own 1–10 scale (1 → 0, 10 → 100), not against other cities. */
const RATING_SCALE = { min: 1, max: 10 };

/** Reviews a city needs for half its review weight: the share earned is n / (n + 5). */
const REVIEWS_FOR_HALF = 5;

/** The share of the score reviews carry: 39% × n / (n + 5); 0 with no reviews. */
export function reviewShare(reviews) {
  return reviews > 0 ? WEIGHTS.review * (reviews / (reviews + REVIEWS_FOR_HALF)) : 0;
}

/**
 * Scores one hypothetical city. Reviews earn their weight (reviewShare); public data
 * shares the rest by its own weights, so `shares` (0-1 each) always sum to 1.
 * @param {{ review: number, reviews: number, safety: number, rent: number, income: number, aqi: number, comfy: number }} v
 * @returns {{ reviewScore, safetyScore, rentScore, aqiScore, climateScore, livability, shares: object, rentShare: number }}
 */
export function scoreCity(v, norms) {
  const rentShare = (v.rent * 12) / v.income;
  const reviewScore = rangeScore(v.review, RATING_SCALE);
  const safetyScore = rangeScore(v.safety, norms.safety);
  // Affordability: half what rent costs, half what locals can afford.
  const rentScore = (rangeScoreInverted(v.rent, norms.rent) + rangeScoreInverted(rentShare, norms.rentShare)) / 2;
  const aqiScore = rangeScoreInverted(v.aqi, norms.aqi);
  const climateScore = rangeScore(v.comfy, norms.comfy);
  const review = reviewShare(v.reviews);
  const rest = (1 - review) / (WEIGHTS.safety + WEIGHTS.rent + WEIGHTS.aqi + WEIGHTS.climate);
  const shares = {
    review,
    safety: WEIGHTS.safety * rest,
    rent: WEIGHTS.rent * rest,
    aqi: WEIGHTS.aqi * rest,
    climate: WEIGHTS.climate * rest,
  };
  const livability = Math.round(
    reviewScore * shares.review +
      safetyScore * shares.safety +
      rentScore * shares.rent +
      aqiScore * shares.aqi +
      climateScore * shares.climate,
  );
  return { reviewScore, safetyScore, rentScore, aqiScore, climateScore, livability, shares, rentShare };
}
