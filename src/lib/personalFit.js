/**
 * Personal livability ("your fit"): the site's livability score re-weighted for one
 * person's priorities. The server sends each city's four parts (0-100, null when it
 * has no data for one); this is their weighted average. With BALANCED it gives back
 * the site's own score (server: src/lib/livabilityWeights.js, same keys and values).
 */

export const WEIGHT_KEYS = ["reviews", "safety", "affordability", "air"];
export const BALANCED = { reviews: 9, safety: 6, affordability: 3, air: 2 };

export const WEIGHT_LABELS = {
  reviews: { label: "What locals say", hint: "How residents rate living there" },
  safety: { label: "Safety", hint: "Crime rates" },
  affordability: { label: "Affordability", hint: "Rent, and rent against local incomes" },
  air: { label: "Clean air", hint: "Air quality" },
};

/** Where "change my priorities" goes: Account when signed in, City Match otherwise. */
export const prioritiesPath = (signedIn) => (signedIn ? "/account#priorities" : "/quiz");

const PUBLIC_KEYS = ["safety", "affordability", "air"];
const num = (v) => (v != null && Number.isFinite(Number(v)) ? Number(v) : null);

/**
 * The person's fit, 0-100 (rounded), or null without data. Mirrors the server's v5
 * blend (src/services/cityStats.js, blendParts): reviews take
 * `parts.reviewConfidence × their share of the weights` (a city earns review weight
 * as reviews come in); public data takes the rest, split by its own weights.
 */
export function personalScore(parts, weights) {
  if (!parts || !weights) return null;
  const w = (k) => Math.max(0, Number(weights[k]) || 0);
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
