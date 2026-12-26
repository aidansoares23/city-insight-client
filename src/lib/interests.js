/**
 * Interests: what someone likes doing, picked on their account. Each one is matched
 * against data the site already has for every city (distances to parks, ski areas and
 * theme parks; miles to the ocean; walkability; climate normals; population), so it
 * costs nothing to use anywhere. The keys mirror the server's fixed list.
 */
import { nearest, formatMiles } from "@/lib/nearby";

const num = (v) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);

/** Nearest place in a group within `maxMiles`, as "Yosemite, 60 mi". */
function nearPlace(group, maxMiles) {
  return (c) => {
    const lat = num(c?.lat);
    const lng = num(c?.lng);
    if (lat == null || lng == null) return null;
    const [p] = nearest(group, lat, lng, 1);
    return p && p.miles <= maxMiles ? `${p.short ?? p.name}, ${formatMiles(p.miles)}` : null;
  };
}

/**
 * `match(city)` returns a short phrase when the city suits the interest, else null.
 * `city` is a list row or a city page's metrics plus lat/lng.
 */
export const INTERESTS = [
  {
    key: "coast",
    label: "The coast",
    match: (c) => {
      const mi = num(c?.oceanMiles);
      if (mi == null || mi > 15) return null;
      return mi <= 3 ? "On the coast" : `Ocean ${Math.max(1, Math.round(mi))} mi away`;
    },
  },
  { key: "nationalParks", label: "National parks", match: nearPlace("nationalParks", 100) },
  { key: "skiing", label: "Skiing", match: nearPlace("skiAreas", 120) },
  { key: "themeParks", label: "Theme parks", match: nearPlace("themeParks", 50) },
  {
    key: "walkable",
    label: "Walking places",
    match: (c) => (num(c?.walkIndex) > 10.5 ? "Walkable" : null),
  },
  {
    key: "warm",
    label: "Warm weather",
    match: (c) => {
      const warm = num(c?.warmDays);
      return warm != null && warm >= 150 ? `${Math.round(warm)} warm days a year` : null;
    },
  },
  {
    key: "mild",
    label: "Mild weather",
    match: (c) => {
      const comfy = num(c?.comfortableDays);
      return comfy != null && comfy >= 280 ? "Mild most of the year" : null;
    },
  },
  {
    key: "smallTown",
    label: "Small towns",
    match: (c) => {
      const pop = num(c?.population);
      return pop != null && pop < 75000 ? "Small town" : null;
    },
  },
  {
    key: "bigCity",
    label: "Big cities",
    match: (c) => {
      const pop = num(c?.population);
      return pop != null && pop >= 300000 ? "Big city" : null;
    },
  },
];

const KEYS = INTERESTS.map((i) => i.key);

/** Known keys in list order, or null when `value` isn't a list. */
export function parseInterests(value) {
  if (!Array.isArray(value)) return null;
  return KEYS.filter((k) => value.includes(k));
}

/** The phrases for the interests this city matches, in list order. */
export function interestMatches(city, interests) {
  if (!city || !interests?.length) return [];
  return INTERESTS.filter((i) => interests.includes(i.key))
    .map((i) => ({ key: i.key, text: i.match(city) }))
    .filter((m) => m.text);
}
