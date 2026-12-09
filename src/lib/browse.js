/**
 * Pure helpers for browsing cities: search suggestions, Explore sort/filter,
 * and the home page's daily featured picks. Kept free of React for testing.
 */

import { fmtMoney, fmtPop } from "@/lib/format";

const MAX_SUGGESTIONS = 6;

/** Cities whose name starts with the query first, then any that contain it. */
export function matchCities(cities, query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const starts = [];
  const contains = [];
  for (const city of cities) {
    const name = String(city.name || "").toLowerCase();
    if (name.startsWith(q)) starts.push(city);
    else if (name.includes(q) || String(city.slug || "").includes(q)) contains.push(city);
  }
  return [...starts, ...contains].slice(0, MAX_SUGGESTIONS);
}

function toNum(value) {
  return value != null && Number.isFinite(Number(value)) ? Number(value) : null;
}

/** Sorts by a numeric field, missing values last. */
function byNumber(field, direction) {
  return (a, b) => {
    const x = toNum(a[field]);
    const y = toNum(b[field]);
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    return direction === "asc" ? x - y : y - x;
  };
}

const byName = (a, b) => String(a.name || "").localeCompare(String(b.name || ""));

/**
 * Sort choices, grouped as shown in the menu. A–Z first: browsing, not ranking.
 * Values are kept short and stable because they live in shared URLs.
 */
export const SORTS = [
  { value: "name", group: "Name", label: "A to Z", compare: byName },
  { value: "name_desc", group: "Name", label: "Z to A", compare: (a, b) => byName(b, a) },
  // Only offered when the person has set priorities (Explore hides it otherwise).
  { value: "fit", group: "Livability", label: "Your fit", compare: byNumber("fitScore", "desc") },
  { value: "livability", group: "Livability", label: "Highest livability", compare: byNumber("livabilityScore", "desc") },
  { value: "livability_asc", group: "Livability", label: "Lowest livability", compare: byNumber("livabilityScore", "asc") },
  { value: "safety", group: "Safety", label: "Safest", compare: byNumber("safetyScore", "desc") },
  { value: "safety_asc", group: "Safety", label: "Least safe", compare: byNumber("safetyScore", "asc") },
  { value: "rent", group: "Rent", label: "Lowest rent", compare: byNumber("medianRent", "asc") },
  { value: "rent_desc", group: "Rent", label: "Highest rent", compare: byNumber("medianRent", "desc") },
  { value: "population_desc", group: "Size", label: "Biggest", compare: byNumber("population", "desc") },
  { value: "population_asc", group: "Size", label: "Smallest", compare: byNumber("population", "asc") },
  { value: "reviews", group: "Reviews", label: "Most reviewed", compare: byNumber("reviewCount", "desc") },
  { value: "reviews_asc", group: "Reviews", label: "Fewest reviews", compare: byNumber("reviewCount", "asc") },
];

/** SORTS grouped for an <optgroup> menu, in order. */
export const SORT_GROUPS = SORTS.reduce((groups, sort) => {
  const last = groups.at(-1);
  if (last?.name === sort.group) last.sorts.push(sort);
  else groups.push({ name: sort.group, sorts: [sort] });
  return groups;
}, []);

/** Whether a sort orders by livability (either direction). */
export const isLivabilitySort = (sort) => sort === "livability" || sort === "livability_asc" || sort === "fit";

const rentFact = (c) => (toNum(c.medianRent) != null ? `${fmtMoney(c.medianRent)}/mo` : null);
const popFact = (c) => (toNum(c.population) != null ? `${fmtPop(c.population)} people` : null);
const SORT_FACTS = {
  safety: (c) => (toNum(c.safetyScore) != null ? `Safety ${toNum(c.safetyScore).toFixed(1)}/10` : "Safety N/A"),
  livability: (c) =>
    toNum(c.livabilityScore) != null ? `Livability ${Math.round(toNum(c.livabilityScore))}/100` : "Livability N/A",
  fit: (c) => (toNum(c.fitScore) != null ? `Your fit ${Math.round(toNum(c.fitScore))}/100` : "Your fit N/A"),
  reviews: (c) => {
    const n = toNum(c.reviewCount) ?? 0;
    return n === 0 ? "No reviews yet" : `${n} ${n === 1 ? "review" : "reviews"}`;
  },
};
// The reverse directions lead with the same fact.
SORT_FACTS.safety_asc = SORT_FACTS.safety;
SORT_FACTS.livability_asc = SORT_FACTS.livability;
SORT_FACTS.reviews_asc = SORT_FACTS.reviews;

/**
 * The one line of facts under a tile. When Explore is sorted by something
 * not normally shown (safety, livability, reviews), that value leads, so the
 * order explains itself. Otherwise: rent and population.
 */
export function factParts(city, sort = "name") {
  const c = city ?? {};
  const lead = SORT_FACTS[sort]?.(c);
  if (lead) return { lead, rest: rentFact(c) };
  const parts = [rentFact(c), popFact(c)].filter(Boolean);
  if (sort === "population_desc" || sort === "population_asc") parts.reverse();
  return { lead: parts.join(" · "), rest: null };
}

/** factParts as one string. */
export function factLine(city, sort = "name") {
  const { lead, rest } = factParts(city, sort);
  return [lead, rest].filter(Boolean).join(" · ");
}

/** Filters by name/state/slug, then sorts. Pure, for testing. */
export function filterAndSort(cities, query, sort) {
  const q = query.trim().toLowerCase();
  const list = q
    ? cities.filter((c) => `${c.name || ""} ${c.state || ""} ${c.slug || ""}`.toLowerCase().includes(q))
    : cities;
  const { compare } = SORTS.find((s) => s.value === sort) ?? SORTS[0];
  return [...list].sort((a, b) => compare(a, b) || byName(a, b));
}

/** Same 8 photo cities all day, a different 8 tomorrow. */
export function pickFeatured(slugs, count, date = new Date()) {
  const day = Math.floor(date.getTime() / 86_400_000);
  const list = [...slugs];
  let seed = day;
  for (let i = list.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const j = seed % (i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.slice(0, count);
}
