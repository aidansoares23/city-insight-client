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

/** Weighted average of the available parts, rounded; null if none overlap a weight above 0. */
export function personalScore(parts, weights) {
  if (!parts || !weights) return null;
  let sum = 0;
  let total = 0;
  for (const key of WEIGHT_KEYS) {
    const part = parts[key];
    const weight = Number(weights[key]) || 0;
    if (part == null || !Number.isFinite(Number(part)) || weight <= 0) continue;
    sum += Number(part) * weight;
    total += weight;
  }
  return total > 0 ? Math.round(sum / total) : null;
}

/**
 * City Match answers (0-10 each) as livability priorities. Walkability and
 * cleanliness come from residents' reviews, so they set "what locals say".
 */
export function weightsFromQuiz(answers) {
  const half = (n) => Math.round(n * 2) / 2;
  const w = {
    reviews: half(((answers.walkability ?? 5) + (answers.cleanliness ?? 5)) / 2),
    safety: half(answers.safety ?? 5),
    affordability: half(answers.affordability ?? 5),
    air: half(answers.environment ?? 5),
  };
  return WEIGHT_KEYS.every((k) => w[k] === 0) ? { ...BALANCED } : w;
}

/** Same weights? (null counts as balanced: the site score.) */
export function sameWeights(a, b) {
  const x = a ?? BALANCED;
  const y = b ?? BALANCED;
  return WEIGHT_KEYS.every((k) => Number(x[k]) === Number(y[k]));
}

/**
 * Cities with `livabilityScore` swapped for the person's fit (the site score kept as
 * `balancedLivabilityScore`), so sorting and tiles work unchanged. Without weights,
 * the list is returned as is.
 */
export function withPersonalScores(cities, weights) {
  if (!weights) return cities;
  return cities.map((c) => ({
    ...c,
    balancedLivabilityScore: c.livabilityScore ?? null,
    livabilityScore: personalScore(c.livabilityParts, weights) ?? c.livabilityScore ?? null,
  }));
}
