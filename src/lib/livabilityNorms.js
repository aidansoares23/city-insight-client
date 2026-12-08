// The ranges every score is measured against. The server refreshes them daily and the
// calculator loads them from /api/livability/norms; these (2026-12-08) are the fallback.
export const FALLBACK_NORMS = {
  review: { min: 4.0, max: 7.4 },          // average overall review (1–10)
  safety: { min: 0,   max: 9.2 },          // safety score (0–10)
  rent:   { min: 1323, max: 3146 },        // median monthly rent in USD
  aqi:    { min: 6,   max: 71 },           // EPA Air Quality Index
};

/** Maps the server's norms to the calculator's keys, keeping the fallback for any missing range. */
export function toCalculatorNorms(serverNorms) {
  const pick = (range, fallback) =>
    Number.isFinite(range?.min) && Number.isFinite(range?.max) && range.max > range.min
      ? { min: range.min, max: range.max }
      : fallback;
  return {
    review: pick(serverNorms?.reviewOverall, FALLBACK_NORMS.review),
    safety: pick(serverNorms?.safetyScore, FALLBACK_NORMS.safety),
    rent: pick(serverNorms?.medianRent, FALLBACK_NORMS.rent),
    aqi: pick(serverNorms?.aqiValue, FALLBACK_NORMS.aqi),
  };
}

