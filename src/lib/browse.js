/**
 * Pure helpers for browsing cities: search suggestions, Explore sort/filter,
 * and the home page's daily featured picks. Kept free of React for testing.
 */

import { fmtMoney, fmtPop } from "@/lib/format";
import { REGION_INFO, regionForCounty } from "@/lib/regions";

const MAX_SUGGESTIONS = 6;

/** Lowercase, periods dropped ("S.L.O." -> "slo"), other punctuation as spaces, trailing ", CA" removed. Same as the server's normalizeQuery. */
export function normalizeQuery(raw) {
  return String(raw ?? "")
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+(ca|california)$/, "")
    .trim();
}

/** The alias a city matched exactly ("slo"), or null. Aliases come from the server, already normalized. */
export function matchedAlias(city, query) {
  const q = normalizeQuery(query);
  return (q && (city.aliases ?? []).find((a) => a === q)) || null;
}

/**
 * How well a city matches a normalized query, matching the server's lib/citySearch.js:
 * exact name or alias 4, name starts with it 3, a name word starts with it 2, contains it 1.
 */
function matchScore(city, q) {
  const name = normalizeQuery(city.name);
  if (name === q || String(city.slug || "") === q.replace(/ /g, "-")) return 4;
  if ((city.aliases ?? []).includes(q)) return 4;
  if (name.startsWith(q)) return 3;
  if (name.split(" ").some((w) => w.startsWith(q))) return 2;
  if (name.includes(q) || String(city.slug || "").includes(q.replace(/ /g, "-"))) return 1;
  return 0;
}

/** Search suggestions: exact names and aliases ("SLO") first, then prefixes, then any that contain it. */
export function matchCities(cities, query) {
  const q = normalizeQuery(query);
  if (!q) return [];
  return cities
    .map((city) => ({ city, score: matchScore(city, q) }))
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score || byName(a.city, b.city))
    .slice(0, MAX_SUGGESTIONS)
    .map((m) => m.city);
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

/** Explore's regions, north to south. */
export const REGIONS = REGION_INFO.map((r) => r.name);
const OTHER_REGION = "Elsewhere in California";

/** The region's one-line description, or null for one we haven't written. */
export const regionBlurb = (region) => REGION_INFO.find((r) => r.name === region)?.blurb ?? null;

/** The region's label in Explore's tab row: shorter where the name is long. */
export const regionTab = (region) => REGION_INFO.find((r) => r.name === region)?.tab ?? region;

/** The city's region for browsing; a county we haven't mapped goes last. */
export const regionOf = (city) => regionForCounty(city?.countyName) ?? OTHER_REGION;

const regionRank = (city) => {
  const i = REGIONS.indexOf(regionOf(city));
  return i === -1 ? REGIONS.length : i;
};

/**
 * Explore's sorts, shown as a few chips: by region first (browsing, not
 * ranking), then the questions people actually ask. Values are short and
 * stable because they live in shared URLs.
 */
export const SORTS = [
  { value: "region", label: "By region", compare: (a, b) => regionRank(a) - regionRank(b) },
  { value: "rent", label: "Lowest rent", compare: byNumber("medianRent", "asc") },
  { value: "safety", label: "Safest", compare: byNumber("safetyScore", "desc") },
  { value: "population_desc", label: "Biggest", compare: byNumber("population", "desc") },
  // Only offered when the person has set priorities (Explore hides it otherwise).
  { value: "fit", label: "Your fit", compare: byNumber("fitScore", "desc") },
];

const rentFact = (c) => (toNum(c.medianRent) != null ? `${fmtMoney(c.medianRent)}/mo` : null);
const popFact = (c) => (toNum(c.population) != null ? `${fmtPop(c.population)} people` : null);
const SORT_FACTS = {
  safety: (c) => (toNum(c.safetyScore) != null ? `Safety ${toNum(c.safetyScore).toFixed(1)}/10` : "Safety N/A"),
  fit: (c) => (toNum(c.fitScore) != null ? `Your fit ${Math.round(toNum(c.fitScore))}/100` : "Your fit N/A"),
};

/**
 * The one line of facts under a tile. When Explore is sorted by something
 * not normally shown (safety, your fit), that value leads, so the order
 * explains itself. Otherwise: rent and population, the sorted one first.
 */
export function factParts(city, sort = "name") {
  const c = city ?? {};
  const lead = SORT_FACTS[sort]?.(c);
  if (lead) return { lead, rest: rentFact(c) };
  const parts = [rentFact(c), popFact(c)].filter(Boolean);
  if (sort === "population_desc") parts.reverse();
  return { lead: parts.join(" · "), rest: null };
}

export const DEFAULT_SORT = SORTS[0].value;

/**
 * Filters by region (if given) and by name/region/slug, then sorts, A to Z
 * within ties. An unknown sort (an old shared link) falls back to the default.
 * Pure, for testing.
 */
export function filterAndSort(cities, query, sort, region = "") {
  const q = query.trim().toLowerCase();
  const list = cities.filter(
    (c) =>
      (!region || regionOf(c) === region) &&
      (!q ||
        `${c.name || ""} ${regionOf(c)} ${c.slug || ""}`.toLowerCase().includes(q) ||
        (c.aliases ?? []).includes(normalizeQuery(q))),
  );
  const { compare } = SORTS.find((s) => s.value === sort) ?? SORTS[0];
  return [...list].sort((a, b) => compare(a, b) || byName(a, b));
}

/** Splits an already sorted list into consecutive { region, cities } runs. */
export function groupByRegion(list) {
  const groups = [];
  for (const city of list) {
    const region = regionOf(city);
    const last = groups.at(-1);
    if (last?.region === region) last.cities.push(city);
    else groups.push({ region, cities: [city] });
  }
  return groups;
}

/** How many cities, and the spread of their median rents, for a region's facts line. */
export function regionStats(cities) {
  const rents = cities.map((c) => toNum(c.medianRent)).filter((n) => n != null);
  return {
    count: cities.length,
    rentLow: rents.length ? Math.min(...rents) : null,
    rentHigh: rents.length ? Math.max(...rents) : null,
  };
}

/** "21 cities · median rent $1,906 to $3,412": the line under a region's name. */
export function regionFacts(cities) {
  const { count, rentLow, rentHigh } = regionStats(cities);
  const parts = [`${count} ${count === 1 ? "city" : "cities"}`];
  if (rentLow != null) {
    parts.push(rentLow === rentHigh ? `median rent ${fmtMoney(rentLow)}` : `median rent ${fmtMoney(rentLow)} to ${fmtMoney(rentHigh)}`);
  }
  return parts.join(" · ");
}

/** A region's preview on the overview: its biggest cities, the ones people know. */
export function previewCities(cities, count) {
  return [...cities].sort((a, b) => byNumber("population", "desc")(a, b) || byName(a, b)).slice(0, count);
}

/** The regions that have at least one city, in REGIONS order. */
export function regionsPresent(cities) {
  const present = new Set(cities.map(regionOf));
  return [...REGIONS, OTHER_REGION].filter((r) => present.has(r));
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
