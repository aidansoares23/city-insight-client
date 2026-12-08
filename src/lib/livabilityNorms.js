/**
 * The livability calculator's math, mirroring the server's v2 formula
 * (server: src/utils/cityStats.js, computeLivabilityV1).
 */

// The ranges every score is measured against. The server refreshes them daily and the
// calculator loads them from /api/livability/norms; these (2026-12-08) are the fallback.
export const FALLBACK_NORMS = {
  review: { min: 4.55, max: 6.82 },        // review average after shrinkage (1–10)
  safety: { min: 0, max: 9.2 },            // safety score (0–10)
  rent: { min: 1323, max: 3146 },          // median monthly rent in USD
  rentShare: { min: 0.196, max: 0.343 },   // yearly rent ÷ median household income
  aqi: { min: 6, max: 71 },                // EPA Air Quality Index
  prior: { mean: 5.66, weight: 5 },        // site-wide average rating and its weight in reviews
};

export const WEIGHTS = { review: 0.45, safety: 0.3, rent: 0.15, aqi: 0.1 };

/** Maps the server's norms to the calculator's keys, keeping the fallback for anything missing. */
export function toCalculatorNorms(serverNorms) {
  const pick = (range, fallback) =>
    Number.isFinite(range?.min) && Number.isFinite(range?.max) && range.max > range.min
      ? { min: range.min, max: range.max }
      : fallback;
  const prior = serverNorms?.reviewPrior;
  return {
    review: pick(serverNorms?.reviewOverall, FALLBACK_NORMS.review),
    safety: pick(serverNorms?.safetyScore, FALLBACK_NORMS.safety),
    rent: pick(serverNorms?.medianRent, FALLBACK_NORMS.rent),
    rentShare: pick(serverNorms?.rentToIncome, FALLBACK_NORMS.rentShare),
    aqi: pick(serverNorms?.aqiValue, FALLBACK_NORMS.aqi),
    prior:
      Number.isFinite(prior?.mean) && Number.isFinite(prior?.weight) && prior.weight > 0
        ? { mean: prior.mean, weight: prior.weight }
        : FALLBACK_NORMS.prior,
  };
}

const clamp100 = (n) => Math.max(0, Math.min(100, n));
const rangeScore = (v, { min, max }) => (max > min ? clamp100(((v - min) / (max - min)) * 100) : null);
const rangeScoreInverted = (v, { min, max }) => (max > min ? clamp100(((max - v) / (max - min)) * 100) : null);

/** A review average blended with the site mean as if it had `prior.weight` extra reviews at that mean. */
export function shrunkRating(average, reviews, prior) {
  return (reviews * average + prior.weight * prior.mean) / (reviews + prior.weight);
}

/**
 * Scores one hypothetical city.
 * @param {{ review: number, reviews: number, safety: number, rent: number, income: number, aqi: number }} v
 * @returns {{ reviewScore, safetyScore, rentScore, aqiScore, livability, shrunk: number, rentShare: number }}
 */
export function scoreCity(v, norms) {
  const shrunk = shrunkRating(v.review, v.reviews, norms.prior);
  const rentShare = (v.rent * 12) / v.income;
  const reviewScore = rangeScore(shrunk, norms.review);
  const safetyScore = rangeScore(v.safety, norms.safety);
  // Affordability: half what rent costs, half what locals can afford.
  const rentScore = (rangeScoreInverted(v.rent, norms.rent) + rangeScoreInverted(rentShare, norms.rentShare)) / 2;
  const aqiScore = rangeScoreInverted(v.aqi, norms.aqi);
  const livability = Math.round(
    reviewScore * WEIGHTS.review + safetyScore * WEIGHTS.safety + rentScore * WEIGHTS.rent + aqiScore * WEIGHTS.aqi,
  );
  return { reviewScore, safetyScore, rentScore, aqiScore, livability, shrunk, rentShare };
}
