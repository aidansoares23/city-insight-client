/**
 * Personal livability ("your fit"): the site's livability score re-weighted for one
 * person's priorities. The server sends each city's parts (0-100, null when it has no
 * data for one); this is their weighted average. With BALANCED it gives back
 * the site's own score (server: src/lib/livabilityWeights.js, same keys and values).
 */

export const WEIGHT_KEYS = ["reviews", "safety", "affordability", "air", "climate"];
export const BALANCED = { reviews: 9, safety: 6, affordability: 3, air: 2, climate: 3 };

export const WEIGHT_LABELS = {
  reviews: { label: "What locals say", hint: "How residents rate living there" },
  safety: { label: "Safety", hint: "Crime rates" },
  affordability: { label: "Affordability", hint: "Rent, and rent against local incomes" },
  air: { label: "Clean air", hint: "Air quality" },
  climate: { label: "Mild weather", hint: "Days a year that are neither hot nor rainy" },
};

const PUBLIC_KEYS = ["safety", "affordability", "air", "climate"];
const num = (v) => (v != null && Number.isFinite(Number(v)) ? Number(v) : null);

/**
 * The person's fit, 0-100 (rounded), or null without data. Mirrors the server's v5/v6
 * blend (src/services/cityStats.js, blendParts): reviews take
 * `parts.reviewConfidence × their share of the weights` (a city earns review weight
 * as reviews come in); public data takes the rest, split by its own weights.
 * Climate's weight counts only when the city has a climate part, as on the server.
 */
export function personalScore(parts, weights) {
  if (!parts || !weights) return null;
  const w = (k) => (k === "climate" && num(parts.climate) == null ? 0 : Math.max(0, Number(weights[k]) || 0));
  const total = WEIGHT_KEYS.reduce((a, k) => a + w(k), 0);
  if (!(total > 0)) return null;
  const pub = PUBLIC_KEYS.filter((k) => num(parts[k]) != null && w(k) > 0);
  const pubWeight = pub.reduce((a, k) => a + w(k), 0);
  const publicScore = pubWeight > 0 ? pub.reduce((a, k) => a + num(parts[k]) * w(k), 0) / pubWeight : null;
  // Older data has no confidence: the review weight was then all or nothing.
  const confidence = num(parts.reviewConfidence) ?? 1;
  const hasReviews = num(parts.reviews) != null && w("reviews") > 0 && confidence > 0;
  let score;
  if (publicScore == null) score = hasReviews ? num(parts.reviews) : null;
  else if (!hasReviews) score = publicScore;
  else {
    const share = confidence * (w("reviews") / total);
    score = num(parts.reviews) * share + publicScore * (1 - share);
  }
  return score == null ? null : Math.round(score);
}

/**
 * Saved weights made usable: a key added since they were saved (climate) gets its
 * balanced value. Null when they aren't weights at all.
 */
export function completeWeights(w) {
  if (!w || typeof w !== "object") return null;
  const out = { ...BALANCED, ...w };
  return WEIGHT_KEYS.every((k) => Number.isFinite(Number(out[k]))) ? out : null;
}

/** Same weights? (null counts as balanced: the site score.) */
export function sameWeights(a, b) {
  const x = a ?? BALANCED;
  const y = b ?? BALANCED;
  return WEIGHT_KEYS.every((k) => Number(x[k]) === Number(y[k]));
}

/** Cities with `fitScore` added (the person's fit); without weights, returned as is. */
export function withPersonalScores(cities, weights) {
  if (!weights) return cities;
  return cities.map((c) => ({ ...c, fitScore: personalScore(c.livabilityParts, weights) }));
}
