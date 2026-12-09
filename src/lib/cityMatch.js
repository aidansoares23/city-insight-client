/**
 * City Match: six quick questions, then the cities that fit. Four are about what a
 * person wants (a rent budget, the ocean, the weather, how everyday life feels) and
 * two are true trade-offs (safety or air against rent). Every answer becomes a part
 * of the match with a weight; "No preference" leaves that part out.
 *
 * Cities are compared by percentile within our own list, not on a min-max scale, so
 * one extreme city (an odd air reading, one very high-crime city) can't squeeze
 * everyone else together. The result is a ranking plus plain words: why each city
 * fits and what it costs you. Numbers stay out of sight.
 */
import { fmtMoney } from "@/lib/format";
import { regionForCounty } from "@/lib/regions";

const num = (v) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const half = (n) => Math.round(n * 2) / 2;

/* ─── The questions ─────────────────────────────────────────────────────── */

/** `needs`: a city field the question depends on; it's skipped if most cities lack it. */
export const QUESTIONS = [
  {
    key: "budget",
    title: "What could you spend on rent each month?",
    needs: "medianRent",
    options: [
      { key: "1800", label: "Under $1,800" },
      { key: "2400", label: "$1,800 to $2,400" },
      { key: "3000", label: "$2,400 to $3,000" },
      { key: "any", label: "Rent won’t decide it" },
    ],
  },
  {
    key: "ocean",
    title: "How close to the ocean?",
    needs: "oceanMiles",
    options: [
      { key: "beach", label: "Near the beach", sub: "Within about 10 miles" },
      { key: "daytrip", label: "Close enough for day trips", sub: "Within about an hour" },
      { key: "any", label: "Doesn’t matter" },
    ],
  },
  {
    key: "weather",
    title: "What weather would you pick?",
    needs: "summerHighF",
    options: [
      { key: "mild", label: "Mild all year", sub: "Few hot days, little rain" },
      { key: "warm", label: "Hot, sunny summers", sub: "Pool and patio weather" },
      { key: "cool", label: "Cool summers", sub: "Sweater evenings, even in July" },
      { key: "any", label: "Doesn’t matter" },
    ],
  },
  {
    key: "feel",
    title: "What should everyday life feel like?",
    needs: "walkIndex",
    options: [
      { key: "walkable", label: "Walk to coffee and shops", sub: "Errands without the car" },
      { key: "quiet", label: "Quiet streets, room to spread out", sub: "A yard, easy parking" },
      { key: "bigcity", label: "Big-city energy", sub: "Lots going on" },
      { key: "any", label: "No preference" },
    ],
  },
  {
    key: "safetyVsRent",
    title: "Which would you rather have?",
    trade: "safety",
    needs: "safetyScore",
    options: [
      { key: "a", label: "A safer neighborhood, even if rent is higher" },
      { key: "b", label: "Lower rent, even if it’s less safe" },
    ],
  },
  {
    key: "airVsRent",
    title: "Which would you rather have?",
    trade: "air",
    needs: "aqiValue",
    options: [
      { key: "a", label: "Cleaner air, even if rent is higher" },
      { key: "b", label: "Lower rent, even with hazier days" },
    ],
  },
];

/** The questions our data can answer: a field most cities have (so a half-synced list skips a step). */
export function availableQuestions(cities) {
  if (!cities?.length) return QUESTIONS;
  return QUESTIONS.filter((q) => cities.filter((c) => num(c[q.needs]) != null).length >= cities.length / 2);
}

/* ─── Turning cities into comparable parts ──────────────────────────────── */

/**
 * Percentile (0-100) of every city on `value`, higher value = higher percentile.
 * Ties share their average rank. Cities without a value are left out.
 */
function percentiles(cities, value) {
  const rows = cities.map((c) => [c.slug, value(c)]).filter(([, v]) => v != null);
  rows.sort((a, b) => a[1] - b[1]);
  const out = new Map();
  const n = rows.length;
  for (let i = 0; i < n; ) {
    let j = i;
    while (j + 1 < n && rows[j + 1][1] === rows[i][1]) j++;
    const rank = n > 1 ? (((i + j) / 2) / (n - 1)) * 100 : 50;
    for (let k = i; k <= j; k++) out.set(rows[k][0], rank);
    i = j + 1;
  }
  return out;
}

const aqi = (c) => (num(c.aqiValue) > 0 ? num(c.aqiValue) : null); // 0 is a missing reading
const neg = (f) => (c) => (f(c) == null ? null : -f(c));
const field = (k) => (c) => num(c[k]);

/** Every city's percentile on each trait, computed once per list. */
export function cityPercentiles(cities) {
  return {
    safety: percentiles(cities, field("safetyScore")),
    air: percentiles(cities, neg(aqi)),
    cheap: percentiles(cities, neg(field("medianRent"))),
    walk: percentiles(cities, field("walkIndex")),
    comfy: percentiles(cities, field("comfortableDays")),
    summer: percentiles(cities, field("summerHighF")),
  };
}

const BUDGET_SLACK = 800; // rent this far over the budget scores 0
const OCEAN = { beach: [8, 30], daytrip: [35, 80] }; // full marks within the first, none past the second

/** 0-100 on a log scale between two populations: city size is felt in multiples, not in people added. */
const sizeScore = (pop, lo, hi) => (pop > 0 ? clamp(((Math.log(pop) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * 100, 0, 100) : null);

/** 100 inside `full` miles, falling to 0 at `none`. */
const falloff = (miles, [full, none]) => (miles == null ? null : clamp(100 - ((miles - full) / (none - full)) * 100, 0, 100));

/** Each part of the match for one city, 0-100 (null when we don't know), given the answers. */
export function cityParts(city, answers, pct) {
  const p = (map) => map.get(city.slug) ?? null;
  const parts = {
    safety: p(pct.safety),
    air: p(pct.air),
    cheap: p(pct.cheap),
  };
  const cap = num(answers.budget);
  const rent = num(city.medianRent);
  if (cap != null) parts.budget = rent == null ? null : clamp(100 - ((rent - cap) / BUDGET_SLACK) * 100, 0, 100);
  if (OCEAN[answers.ocean]) parts.ocean = falloff(num(city.oceanMiles), OCEAN[answers.ocean]);
  if (answers.weather === "mild") parts.weather = p(pct.comfy);
  if (answers.weather === "warm") parts.weather = p(pct.summer);
  if (answers.weather === "cool") parts.weather = p(pct.summer) == null ? null : 100 - p(pct.summer);
  const walk = p(pct.walk);
  const pop = num(city.population);
  const big = sizeScore(pop, 150_000, 750_000); // 0 at a small city, 100 at a major one
  const small = sizeScore(pop, 100_000, 400_000); // 0 at a town, 100 at a large city
  if (answers.feel === "walkable") parts.feel = walk;
  if (answers.feel === "quiet") parts.feel = walk == null || small == null ? null : 0.5 * (100 - walk) + 0.5 * (100 - small);
  if (answers.feel === "bigcity") parts.feel = walk == null || big == null ? null : 0.7 * big + 0.3 * walk;
  return parts;
}

/**
 * How much each part counts. A stated want (budget, ocean, weather, feel) is a big
 * share; safety, air and cheapness always count a little, more for the side a
 * person took in a trade-off.
 */
export function matchWeights(answers) {
  const w = { safety: 2, air: 1, cheap: 1 };
  if (num(answers.budget) != null) w.budget = 5;
  if (OCEAN[answers.ocean]) w.ocean = 4;
  if (["mild", "warm", "cool"].includes(answers.weather)) w.weather = 4;
  if (["walkable", "quiet", "bigcity"].includes(answers.feel)) w.feel = 4;
  if (answers.safetyVsRent === "a") w.safety += 2;
  if (answers.safetyVsRent === "b") w.cheap += 2;
  if (answers.airVsRent === "a") w.air += 2;
  if (answers.airVsRent === "b") w.cheap += 1;
  return w;
}

/** Weighted average of the parts we know, 0-100, or null. */
function blend(parts, weights) {
  let sum = 0;
  let total = 0;
  for (const [k, w] of Object.entries(weights)) {
    if (parts[k] == null || !(w > 0)) continue;
    sum += parts[k] * w;
    total += w;
  }
  return total > 0 ? sum / total : null;
}

/* ─── Ranking ────────────────────────────────────────────────────────────── */

const MAX_PER_REGION = 2;

/** Every city with its parts and match (0-100), best first. */
export function rankCities(cities, answers, weights = matchWeights(answers)) {
  const pct = cityPercentiles(cities);
  return cities
    .map((city) => {
      const parts = cityParts(city, answers, pct);
      return { ...city, parts, match: blend(parts, weights) };
    })
    .filter((c) => c.match != null)
    .sort((a, b) => b.match - a.match || String(a.name).localeCompare(String(b.name)));
}

/**
 * The best `count` cities, at most two from any one region, so the list shows real
 * options instead of nine suburbs of one metro. Cities without a region aren't capped.
 */
export function topMatches(cities, answers, count = 9) {
  const perRegion = new Map();
  const out = [];
  for (const city of rankCities(cities, answers)) {
    const region = regionForCounty(city.countyName);
    if (region && (perRegion.get(region) ?? 0) >= MAX_PER_REGION) continue;
    if (region) perRegion.set(region, (perRegion.get(region) ?? 0) + 1);
    out.push(city);
    if (out.length >= count) break;
  }
  return out;
}

/**
 * The city that would top the list if the budget stretched: the best match with the
 * budget left out, when it isn't already shown and its rent is over the budget.
 * Null without a budget, or when the budget isn't what keeps a better city off the list.
 */
export function stretchPick(cities, answers, shown) {
  const cap = num(answers.budget);
  if (cap == null || !shown.length) return null;
  const { budget: _, ...withoutBudget } = matchWeights(answers);
  const shownSlugs = new Set(shown.map((c) => c.slug));
  const [best] = rankCities(cities, answers, withoutBudget).filter(
    (c) => !shownSlugs.has(c.slug) && num(c.medianRent) > cap,
  );
  if (!best) return null;
  const bestShown = rankCities(shown, answers, withoutBudget)[0];
  if (!bestShown || best.match <= bestShown.match) return null;
  return { city: best, over: Math.round((num(best.medianRent) - cap) / 50) * 50 };
}

/* ─── Words ──────────────────────────────────────────────────────────────── */

// EPA National Walkability Index bands (1-20): 15.26+ "most walkable", 10.51+ "above average".
const EPA_MOST_WALKABLE = 15.26;
const EPA_ABOVE_AVERAGE = 10.51;

const miles = (m) => (m < 1.5 ? "On the coast" : `${Math.round(m)} miles from the beach`);
const deg = (f) => `${Math.round(f)}°F`;

/** What each part sounds like when a city does it well. */
const GOOD = {
  budget: (c, a) =>
    num(c.medianRent) <= num(a.budget)
      ? `Typical rent ${fmtMoney(c.medianRent)}, within your budget`
      : `Typical rent ${fmtMoney(c.medianRent)}, right around your budget`,
  ocean: (c) => miles(num(c.oceanMiles)),
  weather: (c, a) =>
    a.weather === "mild"
      ? `${Math.round(c.comfortableDays)} comfortable days a year`
      : a.weather === "cool" && c.summerHighF <= 78
        ? `Cool summers, highs around ${deg(c.summerHighF)}`
        : `Summer highs around ${deg(c.summerHighF)}`,
  feel: (c, a) =>
    a.feel === "walkable"
      ? num(c.walkIndex) >= EPA_MOST_WALKABLE
        ? "Very walkable"
        : "More walkable than most"
      : a.feel === "quiet"
        ? "Quiet and spread out"
        : "A big, busy city",
  safety: () => "Lower crime than most",
  air: () => "Cleaner air than most",
  cheap: () => "Cheaper than most",
};

/** What each part sounds like when it's the catch. */
const BAD = {
  budget: (c, a) => `Typical rent is about ${fmtMoney(overBudget(c, a))} over your budget`,
  ocean: (c) => `${Math.round(num(c.oceanMiles))} miles from the coast`,
  weather: (c, a) =>
    a.weather === "mild"
      ? c.hotDays > 20
        ? `About ${Math.round(c.hotDays)} days a year at 90°F or hotter`
        : `Only ${Math.round(c.comfortableDays)} comfortable days a year`
      : a.weather === "warm"
        ? `Mild summers, highs around ${deg(c.summerHighF)}`
        : `Hot summers, highs around ${deg(c.summerHighF)}`,
  feel: (c, a) =>
    a.feel === "walkable"
      ? num(c.walkIndex) < EPA_ABOVE_AVERAGE
        ? "Mostly car-dependent"
        : "Less walkable than most"
      : a.feel === "quiet"
        ? "Busier and more built-up"
        : "Smaller and quieter",
  safety: () => "More crime than most",
  air: () => "Hazier air than most",
  cheap: () => "Pricier than most",
};

const STRONG = 65; // a part this good is worth saying
const WEAK = 40; // a part this poor is the catch

/**
 * Up to `limit` reasons a city fits, the ones the person cares most about first.
 * `standout` (for small tiles) leaves out the rent line and orders by what the city
 * does best rather than what matters most, so a row of tiles doesn't repeat itself.
 */
export function reasons(city, answers, limit = 3, { standout = false } = {}) {
  const w = matchWeights(answers);
  return Object.keys(w)
    .filter((k) => !(standout && k === "budget"))
    .filter((k) => city.parts?.[k] != null && (k === "budget" ? overBudget(city, answers) < 100 : city.parts[k] >= STRONG))
    // The always-on parts only speak up when they're a city's real strength.
    .filter((k) => w[k] >= 2 || city.parts[k] >= 80)
    .sort((a, b) => (standout ? city.parts[b] - city.parts[a] : w[b] * city.parts[b] - w[a] * city.parts[a]))
    .slice(0, limit)
    .map((k) => GOOD[k](city, answers));
}

/** Dollars a city's typical rent is over the budget (rounded to $50), or 0. */
function overBudget(city, answers) {
  const cap = num(answers.budget);
  const rent = num(city.medianRent);
  return cap == null || rent == null ? 0 : Math.max(0, Math.round((rent - cap) / 50) * 50);
}

/** The real catches for this person, biggest first (up to `limit`). */
export function catches(city, answers, limit = 2) {
  const w = matchWeights(answers);
  return Object.keys(w)
    .filter((k) => city.parts?.[k] != null && w[k] >= 2 && (k === "budget" ? overBudget(city, answers) >= 100 : city.parts[k] < WEAK))
    .sort((a, b) => w[b] * (100 - city.parts[b]) - w[a] * (100 - city.parts[a]))
    .slice(0, limit)
    .map((k) => BAD[k](city, answers));
}

/** The biggest catch for this person, or null when there isn't a real one. */
export function catchFor(city, answers) {
  return catches(city, answers, 1)[0] ?? null;
}

/** "Under $2,400 · near the beach · mild weather": what the person asked for, in their words. */
export function askedFor(answers, questions = QUESTIONS) {
  return questions
    .filter((q) => !q.trade)
    .map((q) => q.options.find((o) => o.key === answers[q.key] && o.key !== "any"))
    .filter(Boolean)
    .map((o, i) => (i === 0 ? o.label : o.label.charAt(0).toLowerCase() + o.label.slice(1)));
}

const KNOWN_POP = 100_000; // examples come from cities people have heard of

/** "Like San Diego and Santa Barbara": the two best examples of a weather or feel option. */
export function examplesFor(cities, questionKey, optionKey) {
  if (!cities?.length || !["weather", "feel"].includes(questionKey)) return [];
  const answers = { [questionKey]: optionKey };
  const pct = cityPercentiles(cities);
  const known = cities.filter((c) => num(c.population) >= KNOWN_POP || optionKey === "quiet");
  return known
    .map((c) => ({ c, v: cityParts(c, answers, pct)[questionKey] }))
    .filter((x) => x.v != null)
    .sort((a, b) => b.v - a.v || (num(b.c.population) ?? 0) - (num(a.c.population) ?? 0))
    .slice(0, 2)
    .map((x) => x.c.name);
}

/* ─── Livability priorities ("Your fit" across the site) ─────────────────── */

/**
 * The site-wide livability priorities these answers imply (keys of personalFit.js,
 * 1-10). Only the parts livability knows about: the trade-offs, a tight budget
 * nudging affordability up, and the weather answer moving climate (comfortable days
 * count against heat, so someone who wants hot summers cares less about them).
 */
export function livabilityWeightsFrom(answers) {
  const w = { reviews: 5, safety: 5, affordability: 4, air: 3, climate: 3 };
  if (answers.weather === "mild") w.climate += 3;
  if (answers.weather === "warm") w.climate -= 2;
  if (answers.safetyVsRent === "a") w.safety += 3;
  if (answers.safetyVsRent === "b") w.affordability += 3;
  if (answers.airVsRent === "a") w.air += 3;
  if (answers.airVsRent === "b") w.affordability += 2;
  const cap = num(answers.budget);
  if (cap != null && cap <= 2400) w.affordability += 2;
  if (answers.budget === "any") w.affordability -= 2;
  return Object.fromEntries(Object.entries(w).map(([k, v]) => [k, half(clamp(v, 1, 10))]));
}

/**
 * What the safety or air trade-off costs in our own data: how much more the typical
 * rent is in the best third of cities on that trait than in the rest. Null when there's
 * no real premium, so the question doesn't claim one.
 */
export function rentPremium(cities, trait) {
  const value = trait === "safety" ? field("safetyScore") : neg(aqi);
  const rows = cities.filter((c) => value(c) != null && num(c.medianRent) != null).sort((x, y) => value(y) - value(x));
  if (rows.length < 9) return null;
  const median = (xs) => {
    const s = [...xs].sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)];
  };
  const third = Math.floor(rows.length / 3);
  const best = median(rows.slice(0, third).map((c) => num(c.medianRent)));
  const rest = median(rows.slice(third).map((c) => num(c.medianRent)));
  const diff = Math.round((best - rest) / 50) * 50;
  return diff >= 100 ? diff : null;
}
