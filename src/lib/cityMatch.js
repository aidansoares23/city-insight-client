/**
 * City Match: a few "this or that" questions that set a person's livability
 * priorities, then their best cities by "Your fit". Choosing forces trade-offs, so
 * answers differ from person to person (agreeing that everything matters doesn't).
 */
import { WEIGHT_KEYS, WEIGHT_LABELS, withPersonalScores } from "@/lib/personalFit";

/** Five of the six possible pairs; the sixth (locals vs air) follows from the rest. */
export const PAIRS = [
  { a: "safety", b: "affordability", aText: "A safer neighborhood, even if rent is higher", bText: "Lower rent, even if it’s less safe", cost: "safety" },
  { a: "reviews", b: "safety", aText: "A place locals love living in", bText: "The lowest crime numbers" },
  { a: "affordability", b: "reviews", aText: "Rent I can comfortably afford", bText: "A place locals rate highly, even if it costs more" },
  { a: "air", b: "affordability", aText: "Cleaner air, even if rent is higher", bText: "Lower rent, even with hazier days", cost: "air" },
  { a: "air", b: "safety", aText: "Cleaner air", bText: "Lower crime" },
];

export const SIZES = [
  { key: "any", label: "Any size", sub: "No preference" },
  { key: "small", label: "Small city", sub: "Under 200K people" },
  { key: "medium", label: "Mid-size city", sub: "200K to 750K people" },
  { key: "large", label: "Major metro", sub: "750K+ people" },
];

const half = (n) => Math.round(n * 2) / 2;

/**
 * Priorities from the answers ("a", "b" or "none" per pair). Each priority's weight
 * is the share of its pairs it won (no preference counts half), mapped to 1-10, so
 * nothing drops to zero and skipping everything gives equal weights.
 */
export function weightsFromChoices(choices) {
  const won = Object.fromEntries(WEIGHT_KEYS.map((k) => [k, 0]));
  const seen = Object.fromEntries(WEIGHT_KEYS.map((k) => [k, 0]));
  PAIRS.forEach((pair, i) => {
    const pick = choices[i];
    seen[pair.a] += 1;
    seen[pair.b] += 1;
    if (pick === "a") won[pair.a] += 1;
    else if (pick === "b") won[pair.b] += 1;
    else {
      won[pair.a] += 0.5;
      won[pair.b] += 0.5;
    }
  });
  return Object.fromEntries(WEIGHT_KEYS.map((k) => [k, half(1 + 9 * (won[k] / seen[k]))]));
}

/** "Safety, Affordability, Clean air, What locals say": priorities, most important first. */
export function priorityOrder(weights) {
  return [...WEIGHT_KEYS].sort((x, y) => weights[y] - weights[x]).map((k) => WEIGHT_LABELS[k].label);
}

const num = (v) => (v != null && Number.isFinite(Number(v)) ? Number(v) : null);
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : null;
};

/**
 * What the trade-off costs in our own data: how much more the typical rent is in the
 * best third of cities on `key` (safety, or cleanest air) than in the rest. Null when
 * there's no real premium, so the question doesn't claim one.
 */
export function rentPremium(cities, key) {
  const value = key === "safety" ? (c) => num(c.safetyScore) : (c) => (num(c.aqiValue) == null ? null : -num(c.aqiValue));
  const rows = cities.filter((c) => value(c) != null && num(c.medianRent) != null).sort((x, y) => value(y) - value(x));
  if (rows.length < 9) return null;
  const third = Math.floor(rows.length / 3);
  const best = median(rows.slice(0, third).map((c) => num(c.medianRent)));
  const rest = median(rows.slice(third).map((c) => num(c.medianRent)));
  const diff = Math.round((best - rest) / 50) * 50;
  return diff >= 100 ? diff : null;
}

function fitsSize(city, size) {
  const pop = num(city.population);
  if (size === "any" || !size) return true;
  if (pop == null) return false;
  if (size === "small") return pop < 200_000;
  if (size === "medium") return pop >= 200_000 && pop < 750_000;
  return pop >= 750_000;
}

/** The person's best cities by fit, within the chosen size. */
export function topMatches(cities, weights, size, count = 9) {
  return withPersonalScores(cities, weights)
    .filter((c) => c.fitScore != null && fitsSize(c, size))
    .sort((x, y) => y.fitScore - x.fitScore || String(x.name).localeCompare(String(y.name)))
    .slice(0, count);
}

/** "Strong on safety and clean air": the parts a city does well (70+), most important to the person first. */
export function strengths(city, weights) {
  const good = WEIGHT_KEYS.filter((k) => num(city.livabilityParts?.[k]) >= 70)
    .sort((x, y) => weights[y] - weights[x])
    .slice(0, 2)
    .map((k) => WEIGHT_LABELS[k].label.toLowerCase());
  return good.length ? `Strong on ${good.join(" and ")}` : null;
}
