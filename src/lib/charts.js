/**
 * Pure helpers behind the hand-drawn charts (components/charts): the beeswarm layout
 * for the "where it sits" strips, plain-language ranks, and the monthly weather data.
 * No chart library: every chart is HTML and CSS positioned from these numbers.
 */
import api from "@/services/api";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const MONTH_NAMES = MONTHS;

/** A high in this range counts toward a comfortable day (matches the server's climate fixture). */
export const COMFORT_HIGH_F = [60, 89];

/** Position of `value` between `min` and `max`, as 0–1 (clamped). */
export function unitPosition(value, min, max) {
  if (!(max > min)) return 0.5;
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

/**
 * Beeswarm rows for dots on one line: walks the dots left to right and gives each the
 * lowest row where it doesn't touch a dot already placed. `xs` are pixel centres;
 * returns one row number per x (0 = on the line, then 1 above, 2 below, 3 above…).
 */
export function swarmRows(xs, diameter) {
  const order = xs.map((x, i) => i).sort((a, b) => xs[a] - xs[b]);
  const placed = []; // per row: the last x placed there (dots arrive sorted)
  const rows = new Array(xs.length);
  for (const i of order) {
    let row = 0;
    while (placed[row] != null && xs[i] - placed[row] < diameter) row++;
    placed[row] = xs[i];
    rows[i] = row;
  }
  return rows;
}

/** Vertical offset, in diameters, for a swarm row: 0, -1, +1, -2, +2… */
export function rowOffset(row) {
  if (row === 0) return 0;
  return (row % 2 ? -1 : 1) * Math.ceil(row / 2);
}

/**
 * How many of the other values this one beats. `better` is "low" or "high"; ties don't
 * count. Returns null when the value is missing.
 */
export function countBeaten(values, value, better) {
  if (value == null || !Number.isFinite(value)) return null;
  return values.filter((v) => Number.isFinite(v) && (better === "low" ? v > value : v < value)).length;
}

/**
 * "Safer than 57% of the cities we cover": where one value sits among all of them
 * (`values` includes its own). A share, not a count, so it doesn't change meaning as
 * cities are added. Null when it beats none, or there's nothing to compare.
 */
export function rankSentence(values, value, better, beatWord) {
  const beaten = better ? countBeaten(values, value, better) : null;
  if (!beaten) return null;
  const others = values.filter((v) => Number.isFinite(v)).length - 1;
  if (beaten === others) return `${beatWord} every other city we cover`;
  const percent = Math.min(99, Math.max(1, Math.round((beaten / others) * 100)));
  return `${beatWord} ${percent}% of the cities we cover`;
}

/** Index of the single best value ("low" or "high" is better), or null on a tie, too little data or no direction. */
export function bestIndex(values, better) {
  if (!better) return null;
  const nums = values.filter((v) => v != null && Number.isFinite(v));
  if (nums.length < 2) return null;
  const best = better === "low" ? Math.min(...nums) : Math.max(...nums);
  return values.filter((v) => v === best).length > 1 ? null : values.indexOf(best);
}

/** "Jan", "Feb"… */
export const monthShort = (i) => MONTHS[i].slice(0, 3);

/** Joins month indexes into a span ("Nov to Mar") or a pair ("Aug and Sep"). Wraps the year. */
function monthSpan(indexes) {
  if (indexes.length === 1) return monthShort(indexes[0]);
  if (indexes.length === 2) return `${monthShort(indexes[0])} and ${monthShort(indexes[1])}`;
  return `${monthShort(indexes[0])} to ${monthShort(indexes[indexes.length - 1])}`;
}

/** Months where `test` holds, as one run in calendar order, starting after a month where it doesn't. */
function runOf(test) {
  const start = MONTHS.findIndex((_, i) => !test(i));
  if (start === -1) return [];
  const out = [];
  for (let k = 1; k <= 12; k++) {
    const i = (start + k) % 12;
    if (test(i)) out.push(i);
  }
  return out;
}

/**
 * One plain sentence about a year of weather, from `months` = 12 × [high, low, rainy days]:
 * "Highs from 64°F to 80°F. Warmest in Aug and Sep. About 33 rainy days, mostly Nov to Mar."
 */
export function weatherSentence(months) {
  if (!Array.isArray(months) || months.length !== 12) return "";
  const highs = months.map((m) => m[0]);
  const rain = months.map((m) => m[2]);
  const top = Math.max(...highs);
  const parts = [`Highs from ${Math.min(...highs)}°F to ${top}°F.`];

  const warm = runOf((i) => highs[i] >= top - 1);
  if (warm.length && warm.length <= 4) parts.push(`Warmest in ${monthSpan(warm)}.`);

  const rainyDays = Math.round(rain.reduce((a, b) => a + b, 0));
  if (rainyDays < 5) parts.push("Almost never rains.");
  else {
    const wet = runOf((i) => rain[i] >= 3);
    parts.push(
      wet.length && wet.length <= 7
        ? `About ${rainyDays} rainy days, mostly ${monthSpan(wet)}.`
        : `About ${rainyDays} rainy days a year.`,
    );
  }
  return parts.join(" ");
}

/**
 * Temperature range for a weather chart: the lows and highs of every city given,
 * widened to whole tens, so charts drawn side by side share one scale.
 */
export function temperatureRange(monthLists) {
  const all = monthLists.flatMap((months) => (months ?? []).flatMap((m) => [m[0], m[1]]));
  if (!all.length) return [30, 90];
  return [Math.floor(Math.min(...all) / 10) * 10, Math.ceil(Math.max(...all) / 10) * 10];
}

let monthlyClimate = null;

/**
 * Typical weather by month for every city: `{ [slug]: [[high, low, rainyDays] × 12] }`.
 * The data is static (NOAA 1991–2020 normals), so it is loaded once per visit.
 */
export function fetchMonthlyClimate() {
  monthlyClimate ??= api
    .get("/cities/climate/monthly")
    .then((res) => res.data?.cities ?? {})
    .catch((err) => {
      monthlyClimate = null; // let the next page try again
      throw err;
    });
  return monthlyClimate;
}
