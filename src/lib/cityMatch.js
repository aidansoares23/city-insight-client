/**
 * City Match: six quick questions about a person's life, then a few cities that fit
 * and what each one costs them. The questions are about living somewhere (where you
 * are in life, rent, a good weekend, the weather, the pace of a day), not about
 * statistics; the numbers stay underneath.
 *
 * Cities are compared by percentile within our own list, not on a min-max scale, so
 * one extreme city can't squeeze everyone else together. Weekend and pace answers use
 * counts of places around each city's center (city-places.json, from OpenStreetMap),
 * because a fixed radius measures what's near the middle of town, not city size.
 */
import { fmtMoney } from "@/lib/format";
import { regionForCounty } from "@/lib/regions";
import PLACES from "@/lib/city-places.json";

const num = (v) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const half = (n) => Math.round(n * 2) / 2;

/* ─── The questions ─────────────────────────────────────────────────────── */

export const WEEKEND_PICKS = 2;

/**
 * `needs`: a city field the question depends on; it's skipped if most cities lack it.
 * `multi`: up to that many answers.
 */
export const QUESTIONS = [
  {
    key: "stage",
    title: "Where are you in life?",
    options: [
      { key: "student", label: "In school", sub: "Near a campus, rent that works" },
      { key: "early", label: "Early in a career", sub: "Plenty to do after work" },
      { key: "family", label: "Raising kids", sub: "Parks, playgrounds, safer streets" },
      { key: "retiring", label: "Slowing down", sub: "Easy weather, calm streets" },
      { key: "any", label: "Rather not say" },
    ],
  },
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
    key: "weekend",
    title: "What does a good weekend look like?",
    note: "Pick up to two.",
    multi: WEEKEND_PICKS,
    skip: "Skip, a bit of everything",
    options: [
      { key: "beach", label: "A day at the beach" },
      { key: "hills", label: "Hiking in the hills" },
      { key: "food", label: "Good food, a night out" },
      { key: "culture", label: "Museums and shows" },
      { key: "parks", label: "Parks and open space" },
    ],
  },
  {
    key: "weather",
    title: "What weather would you pick?",
    needs: "summerHighF",
    options: [
      { key: "mild", label: "Mild all year", sub: "Few hot days, little rain" },
      { key: "warm", label: "Warm, sunny summers", sub: "Highs in the upper 80s" },
      { key: "cool", label: "Cool summers", sub: "Sweater evenings, even in July" },
      { key: "any", label: "Doesn’t matter" },
    ],
  },
  {
    key: "pace",
    title: "What should an ordinary day feel like?",
    options: [
      { key: "walkable", label: "Walk to coffee and dinner", sub: "A real downtown nearby" },
      { key: "quiet", label: "Quiet streets, room to spread out", sub: "A yard, easy parking" },
      { key: "bigcity", label: "Big-city energy", sub: "Always something going on" },
      { key: "any", label: "No preference" },
    ],
  },
  {
    key: "avoid",
    title: "Anything that rules a city out?",
    multi: 4,
    skip: "Nothing rules a city out",
    chipLabel: "Rule out", // shown before these chips in the answer bar, so they don't read as wants
    options: [
      { key: "crime", label: "More crime than most", sub: "Skip the bottom quarter on safety" },
      { key: "heat", label: "Summers in the mid 90s", sub: "Highs of 95°F or more" },
      { key: "smog", label: "Hazy air", sub: "Skip the bottom quarter on air quality" },
      { key: "car", label: "Driving everywhere", sub: "Skip the most car-dependent quarter" },
    ],
  },
];

/** The questions our data can answer: a field most cities have (so a half-synced list skips a step). */
export function availableQuestions(cities) {
  if (!cities?.length) return QUESTIONS;
  return QUESTIONS.filter((q) => !q.needs || cities.filter((c) => num(c[q.needs]) != null).length >= cities.length / 2);
}

/** Weekend answers as a list (the answer may be missing, one key, or a list). */
export const listOf = (answers, key) => [].concat(answers?.[key] ?? []).filter((k) => k && k !== "any");
export const weekendOf = (answers) => listOf(answers, "weekend");

/* ─── Turning cities into comparable parts ──────────────────────────────── */

/** The city with its OpenStreetMap place counts, when we have them. */
export const placesFor = (city) => PLACES.cities?.[city?.slug] ?? null;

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
const place = (k) => (c) => num(placesFor(c)?.[k]);

/** Every city's percentile on each trait, computed once per list. */
export function cityPercentiles(cities) {
  return {
    safety: percentiles(cities, field("safetyScore")),
    air: percentiles(cities, neg(aqi)),
    cheap: percentiles(cities, neg(field("medianRent"))),
    walk: percentiles(cities, field("walkIndex")),
    comfy: percentiles(cities, field("comfortableDays")),
    summer: percentiles(cities, field("summerHighF")),
    eat: percentiles(cities, place("eat")),
    night: percentiles(cities, place("night")),
    culture: percentiles(cities, place("culture")),
    play: percentiles(cities, place("play")),
    parks: percentiles(cities, place("parks")),
    peaks: percentiles(cities, place("peaks")),
    wild: percentiles(cities, place("wild")),
    livability: percentiles(cities, field("livabilityScore")),
  };
}

const BUDGET_SLACK = 800; // rent this far over the budget scores 0
const BEACH = [8, 40]; // full marks within 8 miles of the ocean, none past 40
const CAMPUS_KM = [4, 12]; // full marks within 4 km of a major campus, none past 12
const WARM_TARGET = 89; // "upper 80s": the summer high a warm-weather person wants
const WARM_PER_DEGREE = 7; // points lost per degree away from it (109°F scores 0)

/** 0-100 on a log scale between two populations: city size is felt in multiples, not in people added. */
const sizeScore = (pop, lo, hi) => (pop > 0 ? clamp(((Math.log(pop) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * 100, 0, 100) : null);

/** 100 inside `full`, falling to 0 at `none`. */
const falloff = (d, [full, none]) => (d == null ? null : clamp(100 - ((d - full) / (none - full)) * 100, 0, 100));

/** Weighted mix of known values; null if any is missing. */
const mix = (...pairs) => (pairs.some(([v]) => v == null) ? null : pairs.reduce((s, [v, w]) => s + v * w, 0));

/** Each part of the match for one city, 0-100 (null when we don't know), given the answers. */
export function cityParts(city, answers, pct) {
  const p = (map) => map.get(city.slug) ?? null;
  const parts = { safety: p(pct.safety), air: p(pct.air), cheap: p(pct.cheap) };

  const cap = num(answers.budget);
  const rent = num(city.medianRent);
  if (cap != null) parts.budget = rent == null ? null : clamp(100 - ((rent - cap) / BUDGET_SLACK) * 100, 0, 100);

  if (answers.stage === "student") parts.campus = placesFor(city) ? (falloff(placesFor(city).campus?.km ?? 99, CAMPUS_KM)) : null;
  if (answers.stage === "family") parts.family = mix([p(pct.play), 0.6], [p(pct.parks), 0.4]);
  if (answers.stage === "early") parts.going = mix([p(pct.eat), 0.5], [p(pct.night), 0.5]);

  for (const k of weekendOf(answers)) {
    if (k === "beach") parts.beach = falloff(num(city.oceanMiles), BEACH);
    if (k === "hills") parts.hills = mix([p(pct.peaks), 0.6], [p(pct.wild), 0.4]);
    if (k === "food") parts.food = mix([p(pct.eat), 0.6], [p(pct.night), 0.4]);
    if (k === "culture") parts.culture = p(pct.culture);
    if (k === "parks") parts.parks = mix([p(pct.parks), 0.5], [p(pct.wild), 0.5]);
  }

  const high = num(city.summerHighF);
  if (answers.weather === "mild") parts.weather = p(pct.comfy);
  if (answers.weather === "warm") parts.weather = high == null ? null : clamp(100 - Math.abs(high - WARM_TARGET) * WARM_PER_DEGREE, 0, 100);
  if (answers.weather === "cool") parts.weather = p(pct.summer) == null ? null : 100 - p(pct.summer);

  // Downtown life is mostly what's within a short walk of the center; the EPA index adds street layout.
  const downtown = mix([p(pct.eat), 0.6], [p(pct.walk), 0.4]) ?? p(pct.walk);
  const pop = num(city.population);
  if (answers.pace === "walkable") parts.pace = downtown;
  if (answers.pace === "quiet") parts.pace = mix([downtown == null ? null : 100 - downtown, 0.5], [sizeScore(pop, 60_000, 400_000) == null ? null : 100 - sizeScore(pop, 60_000, 400_000), 0.5]);
  if (answers.pace === "bigcity") parts.pace = mix([sizeScore(pop, 150_000, 1_000_000), 0.6], [downtown, 0.4]);

  if (!hasWants(answers)) parts.livability = p(pct.livability);
  return parts;
}

/** True when any answer is a real want (not "any" / skipped). */
export function hasWants(answers) {
  return (
    num(answers.budget) != null ||
    ["student", "early", "family"].includes(answers.stage) ||
    weekendOf(answers).length > 0 ||
    ["mild", "warm", "cool"].includes(answers.weather) ||
    ["walkable", "quiet", "bigcity"].includes(answers.pace)
  );
}

/**
 * How much each part counts. Stated wants are the big shares; safety, air and
 * cheapness always count a little, and where a person is in life tilts them.
 */
export function matchWeights(answers) {
  const w = { safety: 2, air: 1, cheap: answers.budget === "any" ? 0 : 1 };
  if (num(answers.budget) != null) w.budget = 5;
  for (const k of weekendOf(answers)) w[k] = 4;
  if (["mild", "warm", "cool"].includes(answers.weather)) w.weather = 4;
  if (["walkable", "quiet", "bigcity"].includes(answers.pace)) w.pace = 4;
  if (answers.stage === "student") Object.assign(w, { campus: 4, cheap: w.cheap + 1 });
  if (answers.stage === "early") w.going = 2;
  if (answers.stage === "family") Object.assign(w, { family: 3, safety: w.safety + 2 });
  if (answers.stage === "retiring") Object.assign(w, { safety: w.safety + 2, air: w.air + 1 });
  if (!hasWants(answers)) w.livability = 4;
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

/**
 * Dealbreakers: a city that fails one is left out, as long as at least MIN_LEFT
 * cities pass all of them. If the answers rule out nearly everything, nothing is
 * left out and each failure costs AVOID_COST points instead, so there's still a list.
 */
const AVOID = {
  crime: (c, pct) => (pct.safety.get(c.slug) ?? 100) < 25,
  heat: (c) => (num(c.summerHighF) ?? 0) >= 95,
  smog: (c, pct) => (pct.air.get(c.slug) ?? 100) < 25,
  car: (c, pct) => (pct.walk.get(c.slug) ?? 100) < 25,
};
const MIN_LEFT = 5;
const AVOID_COST = 20;

/** The dealbreakers a city fails, given the answers. */
export function ruledOutBy(city, answers, pct) {
  return listOf(answers, "avoid").filter((k) => AVOID[k]?.(city, pct));
}

const MAX_PER_REGION = 2;
const REGION_GAP = 6; // a region past its cap still gets a city that beats every other option by this much
const VALUE_WITHIN = 8; // a "best value" pick may trail the best fit by this many points
const VALUE_SAVES = 150; // ... and must save at least this much on typical rent

/** Every city with its parts and match (0-100), best first. */
export function rankCities(cities, answers, weights = matchWeights(answers)) {
  const pct = cityPercentiles(cities);
  const scored = cities
    .map((city) => {
      const parts = cityParts(city, answers, pct);
      return { ...city, parts, match: blend(parts, weights), ruledOut: ruledOutBy(city, answers, pct) };
    })
    .filter((c) => c.match != null);
  const passing = scored.filter((c) => c.ruledOut.length === 0);
  const kept =
    passing.length >= MIN_LEFT || passing.length === scored.length
      ? passing
      : scored.map((c) => ({ ...c, match: Math.max(0, c.match - AVOID_COST * c.ruledOut.length) }));
  return kept.sort((a, b) => b.match - a.match || String(a.name).localeCompare(String(b.name)));
}

/**
 * The best `count` cities, at most two from any one region, so the list shows real
 * options instead of nine suburbs of one metro. Cities without a region aren't capped.
 */
export function topMatches(cities, answers, count = 9) {
  const perRegion = new Map();
  const out = [];
  const ranked = rankCities(cities, answers);
  const full = (c) => {
    const region = regionForCounty(c.countyName);
    return region && (perRegion.get(region) ?? 0) >= MAX_PER_REGION;
  };
  for (const [i, city] of ranked.entries()) {
    const region = regionForCounty(city.countyName);
    if (full(city)) {
      // Over the cap, but so far ahead of the next city we could show instead that hiding it would mislead.
      const next = ranked.slice(i + 1).find((c) => !full(c));
      if (next && city.match - next.match < REGION_GAP) continue;
    }
    if (region) perRegion.set(region, (perRegion.get(region) ?? 0) + 1);
    out.push(city);
    if (out.length >= count) break;
  }
  return out;
}

/**
 * Three picks that differ, then the rest:
 *   best   the best fit
 *   value  a nearly-as-good city that's clearly cheaper, when there is one
 *   other  the best fit in a region the first picks aren't in
 * Each pick is `{ kind, city }`; `more` is the rest of the list, in order.
 */
export function featuredMatches(cities, answers, count = 9) {
  const ranked = rankCities(cities, answers);
  if (!ranked.length) return { picks: [], more: [] };
  const [best] = ranked;
  const picks = [{ kind: "best", city: best }];
  const rentOf = (c) => num(c.medianRent);

  const value = ranked
    .slice(1)
    .filter((c) => c.match >= best.match - VALUE_WITHIN && rentOf(c) != null && rentOf(best) != null && rentOf(best) - rentOf(c) >= VALUE_SAVES)
    .sort((a, b) => rentOf(a) - rentOf(b))[0];
  if (value) picks.push({ kind: "value", city: value });

  const regions = new Set(picks.map((p) => regionForCounty(p.city.countyName)));
  const taken = () => new Set(picks.map((p) => p.city.slug));
  const other = ranked.find((c) => !taken().has(c.slug) && !regions.has(regionForCounty(c.countyName)));
  if (other) picks.push({ kind: "other", city: other });

  const chosen = taken();
  const more = topMatches(cities, answers, count + picks.length).filter((c) => !chosen.has(c.slug)).slice(0, count - picks.length);
  return { picks, more };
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
  const [best] = rankCities(cities, answers, withoutBudget).filter((c) => !shownSlugs.has(c.slug) && num(c.medianRent) > cap);
  if (!best) return null;
  const bestShown = rankCities(shown, answers, withoutBudget)[0];
  if (!bestShown || best.match <= bestShown.match) return null;
  return { city: best, over: Math.round((num(best.medianRent) - cap) / 50) * 50 };
}

/* ─── Words ──────────────────────────────────────────────────────────────── */

const miles = (m) => (m < 1.5 ? "On the coast" : `${Math.round(m)} miles from the beach`);
const deg = (f) => `${Math.round(f)}°F`;
const campusName = (c) => placesFor(c)?.campus?.name ?? "a university";

/** What each part sounds like when a city does it well. */
const GOOD = {
  budget: (c, a) =>
    num(c.medianRent) <= num(a.budget)
      ? `Median rent ${fmtMoney(c.medianRent)}, within your budget`
      : `Median rent ${fmtMoney(c.medianRent)}, right around your budget`,
  campus: (c) => `Home to ${campusName(c)}`,
  family: () => "Lots of parks and playgrounds",
  going: () => "A lively downtown",
  beach: (c) => miles(num(c.oceanMiles)),
  hills: () => "Hills and trails close by",
  food: () => "Plenty of places to eat and go out",
  culture: () => "Museums, theaters and galleries",
  parks: () => "Parks and open space all around",
  weather: (c, a) =>
    a.weather === "mild"
      ? `${Math.round(c.comfortableDays)} comfortable days a year`
      : a.weather === "cool"
        ? `Cool summers, highs around ${deg(c.summerHighF)}`
        : `Warm summers, highs around ${deg(c.summerHighF)}`,
  pace: (c, a) => (a.pace === "walkable" ? "A walkable downtown" : a.pace === "quiet" ? "Quiet and spread out" : "A big, busy city"),
  safety: () => "Lower crime than most",
  air: () => "Cleaner air than most",
  cheap: () => "Cheaper than most",
  livability: () => "Scores well all around",
};

/** What each part sounds like when it's the catch. */
const BAD = {
  budget: (c, a) => `Median rent is about ${fmtMoney(overBudget(c, a))} over your budget`,
  campus: (c) => (placesFor(c)?.campus ? `The nearest big campus is ${Math.round(placesFor(c).campus.km)} km away` : "No major university nearby"),
  family: () => "Fewer parks and playgrounds than most",
  going: () => "Quiet in the evenings",
  beach: (c) => `${Math.round(num(c.oceanMiles))} miles from the coast`,
  hills: () => "Flat, with few trails nearby",
  food: () => "Fewer places to eat and go out than most",
  culture: () => "Not much in the way of museums or shows",
  parks: () => "Less open space than most",
  weather: (c, a) =>
    a.weather === "mild"
      ? c.hotDays > 20
        ? `About ${Math.round(c.hotDays)} days a year at 90°F or hotter`
        : `Only ${Math.round(c.comfortableDays)} comfortable days a year`
      : a.weather === "warm"
        ? num(c.summerHighF) > WARM_TARGET
          ? `Very hot summers, highs around ${deg(c.summerHighF)}`
          : `Mild summers, highs around ${deg(c.summerHighF)}`
        : `Hot summers, highs around ${deg(c.summerHighF)}`,
  pace: (c, a) =>
    a.pace === "walkable" ? "Mostly car-dependent" : a.pace === "quiet" ? "Busier and more built-up" : "Smaller and quieter",
  // Someone who ruled out high crime only sees cities above the bottom quarter, so say how far above.
  safety: (c, a) => (listOf(a, "avoid").includes("crime") ? "Crime a bit above average" : "More crime than most"),
  air: (c, a) => (listOf(a, "avoid").includes("smog") ? "Air a bit hazier than average" : "Hazier air than most"),
  cheap: () => "Pricier than most",
  livability: () => "Middling scores overall",
};

const STRONG = 65; // a part this good is worth saying
const SOFT = 50; // the weakest part below this is the trade-off worth knowing

/**
 * Up to `limit` reasons a city fits, the ones the person cares most about first.
 * `standout` (for small tiles) leaves out the rent line and orders by what the city
 * does best rather than what matters most, so a row of tiles doesn't repeat itself.
 */
export function reasons(city, answers, limit = 3, { standout = false } = {}) {
  const w = matchWeights(answers);
  return Object.keys(w)
    .filter((k) => w[k] > 0 && !(standout && k === "budget"))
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
    .filter((k) => city.parts?.[k] != null && w[k] >= 2 && (k === "budget" ? overBudget(city, answers) >= 100 : city.parts[k] < SOFT))
    .sort((a, b) => w[b] * (100 - city.parts[b]) - w[a] * (100 - city.parts[a]))
    .slice(0, limit)
    .map((k) => BAD[k](city, answers));
}

/**
 * One honest trade-off for a pick: its biggest catch, or else the weakest thing it
 * does among what counts, or, for a city that does everything well, what rent costs.
 */
export function tradeOff(city, answers) {
  const [first] = catches(city, answers, 1);
  if (first) return first;
  const w = matchWeights(answers);
  const weakest = Object.keys(w)
    .filter((k) => w[k] > 0 && k !== "budget" && city.parts?.[k] != null && city.parts[k] < SOFT)
    .sort((a, b) => city.parts[a] - city.parts[b])[0];
  if (weakest) return BAD[weakest](city, answers);
  return plainCatch(city, answers);
}

/**
 * For a city that does well on everything asked: the plainest thing about it a
 * person might not expect, from its own numbers, or else what rent costs.
 */
function plainCatch(city, answers) {
  const hot = num(city.hotDays);
  const ocean = num(city.oceanMiles);
  const walk = num(city.walkIndex);
  if (hot != null && hot >= 30 && answers.weather !== "warm") return `About ${Math.round(hot)} days a year at 90°F or hotter`;
  if (walk != null && walk < 11 && answers.pace !== "quiet") return "Mostly car-dependent";
  if (ocean != null && ocean >= 40 && !weekendOf(answers).includes("beach")) return `${Math.round(ocean)} miles from the coast`;
  const rent = num(city.medianRent);
  return rent != null ? `Median rent is ${fmtMoney(rent)}` : null;
}

/** "In school · under $1,800 · beach, food": what the person asked for, in their words. */
export function askedFor(answers, questions = QUESTIONS) {
  const lower = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  const words = [];
  for (const q of questions) {
    const keys = q.multi ? listOf(answers, q.key) : [answers[q.key]];
    let labels = q.options.filter((o) => keys.includes(o.key) && o.key !== "any").map((o) => o.label);
    // Dealbreakers are things to avoid; said plainly so they don't read as wants.
    if (q.key === "avoid" && labels.length) labels = [`Ruling out ${labels.map(lower).join(" and ")}`];
    if (labels.length) words.push(labels.map((t, i) => (words.length === 0 && i === 0 ? t : lower(t))).join(" and "));
  }
  return words;
}

const KNOWN_POP = 100_000; // examples come from cities people have heard of

/** "Like San Diego and Santa Barbara": the two best examples of an answer. */
export function examplesFor(cities, questionKey, optionKey) {
  if (!cities?.length || !["weekend", "weather", "pace"].includes(questionKey) || optionKey === "any") return [];
  const answers = { [questionKey]: optionKey };
  const partKey = questionKey === "weekend" ? optionKey : questionKey;
  const pct = cityPercentiles(cities);
  const known = cities.filter((c) => num(c.population) >= KNOWN_POP || optionKey === "quiet");
  return known
    .map((c) => ({ c, v: cityParts(c, answers, pct)[partKey] }))
    .filter((x) => x.v != null)
    .sort((a, b) => b.v - a.v || (num(b.c.population) ?? 0) - (num(a.c.population) ?? 0))
    .slice(0, 2)
    .map((x) => x.c.name);
}

/* ─── Livability priorities ("Your fit" across the site) ─────────────────── */

/**
 * The site-wide livability priorities these answers imply (keys of personalFit.js,
 * 1-10). Only the parts livability knows about: where a person is in life, a tight
 * budget nudging affordability up, and the weather answer moving climate.
 */
export function livabilityWeightsFrom(answers) {
  const w = { reviews: 5, safety: 5, affordability: 4, air: 3, climate: 3 };
  if (answers.weather === "mild") w.climate += 3;
  if (answers.weather === "warm") w.climate -= 2;
  if (answers.stage === "student") w.affordability += 3;
  if (answers.stage === "family") w.safety += 3;
  if (answers.stage === "retiring") Object.assign(w, { safety: w.safety + 2, climate: w.climate + 2, air: w.air + 1 });
  const cap = num(answers.budget);
  if (cap != null && cap <= 2400) w.affordability += 2;
  if (answers.budget === "any") w.affordability -= 2;
  return Object.fromEntries(Object.entries(w).map(([k, v]) => [k, half(clamp(v, 1, 10))]));
}
