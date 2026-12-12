/**
 * "Your city": things for people who already live somewhere. Their home city (kept in
 * this browser), what the weather usually does this month (NOAA monthly normals), and
 * cities within a day trip whose weather is good this month.
 */
import api from "@/services/api";
import { milesBetween, nearest } from "@/lib/nearby";

const STORAGE_KEY = "ci.yourCity";

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** The saved home city slug, or null. */
export function getYourCity() {
  try {
    return localStorage.getItem(STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

/** Saves (or with null, forgets) the home city slug. */
export function setYourCity(slug) {
  try {
    if (slug) localStorage.setItem(STORAGE_KEY, slug);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private mode: the choice lasts for this visit only.
  }
}

/** `{ [slug]: [[high, low, rainyDays] × 12] }` from the server's NOAA file. */
export function fetchMonthlyClimate() {
  return api.get("/cities/climate/monthly").then((res) => res.data?.cities ?? {});
}

/** Highs this far outside 65–80°F, plus rain, make a month less pleasant. 0 is ideal. */
export function discomfort([high, , rainyDays]) {
  const temp = high < 65 ? 65 - high : high > 80 ? (high - 80) * 1.5 : 0;
  return temp + rainyDays * 1.5;
}

/** "Mild and dry", "Hot", "Cool and wet"... a few words for a month's weather. */
export function monthWords([high, , rainyDays]) {
  const temp = high >= 90 ? "Hot" : high >= 80 ? "Warm" : high >= 65 ? "Mild" : high >= 55 ? "Cool" : "Cold";
  const rain = rainyDays >= 6 ? "wet" : rainyDays <= 1 ? "dry" : null;
  return rain ? `${temp} and ${rain}` : temp;
}

const listWords = (items) =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

const rainyText = (n) => (n < 0.5 ? "almost no rain" : `about ${Math.round(n) || 1} rainy ${Math.round(n) === 1 ? "day" : "days"}`);

/**
 * Plain sentences about a month in the home city: this month, next month, and the
 * nicest months of the year. Null without data.
 */
export function thisMonth(months, monthIndex) {
  if (!Array.isArray(months) || months.length !== 12) return null;
  const m = months[monthIndex];
  const next = months[(monthIndex + 1) % 12];
  const nice = months
    .map((row, i) => ({ i, d: discomfort(row) }))
    .filter((x) => x.d <= 4)
    .map((x) => MONTH_NAMES[x.i]);
  const warmest = months.reduce((best, row, i) => (row[0] > months[best][0] ? i : best), 0);

  const change = next[0] - m[0];
  const nextLine =
    Math.abs(change) < 3
      ? `${MONTH_NAMES[(monthIndex + 1) % 12]} is much the same.`
      : `${MONTH_NAMES[(monthIndex + 1) % 12]} runs about ${Math.abs(change)}° ${change > 0 ? "warmer" : "cooler"}.`;

  return {
    month: MONTH_NAMES[monthIndex],
    words: monthWords(m),
    high: m[0],
    low: m[1],
    rainy: rainyText(m[2]),
    nextLine,
    niceLine: nice.length
      ? nice.length === 12
        ? "Comfortable all year."
        : `Nicest months: ${listWords(nice)}.`
      : `Warmest month: ${MONTH_NAMES[warmest]}, around ${months[warmest][0]}°.`,
  };
}

/** How far a day trip goes, straight-line. */
export const DAY_TRIP_MILES = 150;

/**
 * Cities within a day trip with good weather this month, most pleasant first, ties to
 * the closer one. Each: `{ city, miles, row, reason }`. Skips the home city and anywhere
 * under 10 miles away (that's just across town).
 */
export function getaways({ home, cities, monthly, monthIndex, limit = 6 }) {
  const homeRow = monthly?.[home?.slug]?.[monthIndex] ?? null;
  if (!home || !Number.isFinite(home.lat) || !Number.isFinite(home.lng)) return [];
  return (cities ?? [])
    .filter((c) => c.slug !== home.slug && Number.isFinite(c.lat) && Number.isFinite(c.lng) && monthly?.[c.slug])
    .map((c) => {
      const row = monthly[c.slug][monthIndex];
      const miles = milesBetween(home.lat, home.lng, c.lat, c.lng);
      return { city: c, miles, row, score: discomfort(row) + miles / 40 };
    })
    .filter((g) => g.miles >= 10 && g.miles <= DAY_TRIP_MILES)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map(({ city, miles, row }) => ({ city, miles, row, reason: getawayReason(row, homeRow) }));
}

/** "Highs around 72°, dry" plus how it compares with home when that's the point. */
export function getawayReason(row, homeRow) {
  const base = `Highs around ${row[0]}°, ${rainyText(row[2])}`;
  if (!homeRow) return base;
  const diff = row[0] - homeRow[0];
  if (diff <= -6) return `${base}. ${-diff}° cooler than home`;
  if (diff >= 6) return `${base}. ${diff}° warmer than home`;
  if (homeRow[2] - row[2] >= 2) return `${base}. Drier than home`;
  return base;
}

/**
 * Farther out, in season: the nearest ski area (December to March) or national park
 * (April to October), plus the nearest theme park all year.
 */
export function inSeason(lat, lng, monthIndex) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];
  const winter = monthIndex <= 2 || monthIndex === 11;
  const out = [];
  if (winter) {
    const [ski] = nearest("skiAreas", lat, lng, 1);
    if (ski) out.push({ ...ski, kind: "Ski season" });
  } else if (monthIndex >= 3 && monthIndex <= 9) {
    const [park] = nearest("nationalParks", lat, lng, 1);
    if (park) out.push({ ...park, kind: "National park" });
  }
  const [theme] = nearest("themeParks", lat, lng, 1);
  if (theme) out.push({ ...theme, kind: "Theme park" });
  return out;
}
