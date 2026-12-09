/**
 * Plain-language traits for a city: what the weather, getting around and the coast are
 * like, from its public data (NOAA climate normals, the EPA walkability index, distance
 * to the ocean). Words first, numbers as the small print. Each trait is null when the
 * data is missing.
 */

const num = (v) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const deg = (f) => `${Math.round(f)}°F`;

/** Weather: a headline from summer heat and comfortable days, plus the figures behind it. */
export function weatherTrait(m) {
  const summer = num(m?.summerHighF);
  const winter = num(m?.winterLowF);
  const comfy = num(m?.comfortableDays);
  const hot = num(m?.hotDays);
  const rainy = num(m?.rainyDays);
  if (summer == null && comfy == null) return null;

  let headline;
  if (summer != null && summer >= 90) headline = "Hot summers";
  else if (summer != null && summer < 72) headline = "Cool summers";
  else if (comfy != null && comfy >= 290) headline = "Mild all year";
  else headline = "Warm summers";

  const detail = [
    summer != null && `Summer highs around ${deg(summer)}`,
    winter != null && `winter lows around ${deg(winter)}`,
  ].filter(Boolean).join(", ");

  const note =
    hot != null && hot >= 30
      ? `${Math.round(hot)} days a year at 90°F or hotter`
      : comfy != null
        ? `${Math.round(comfy)} comfortable days a year${rainy != null ? `, ${Math.round(rainy)} rainy` : ""}`
        : null;

  return { label: "Weather", headline, detail: detail || null, note };
}

/**
 * Getting around, from the EPA National Walkability Index (1–20) using the EPA's own
 * bands. The index measures street layout, transit and how mixed the land use is, not
 * whether there's a nice downtown, so the wording stays modest.
 */
export function walkTrait(m) {
  const w = num(m?.walkIndex);
  if (w == null) return null;
  let headline;
  if (w > 15.25) headline = "Very walkable";
  else if (w > 10.5) headline = "Walkable in places";
  else if (w > 5.75) headline = "Mostly car-dependent";
  else headline = "Car-dependent";
  return {
    label: "Getting around",
    headline,
    detail: `EPA walkability index ${w.toFixed(1)} of 20`,
    note: "Street layout, transit and nearby shops and jobs",
  };
}

/** The coast: how far the open Pacific is from the city center. */
export function coastTrait(m) {
  const mi = num(m?.oceanMiles);
  if (mi == null) return null;
  let headline;
  if (mi <= 3) headline = "On the coast";
  else if (mi <= 15) headline = "Near the coast";
  else if (mi <= 50) headline = "An easy drive to the beach";
  else headline = "Inland";
  const rounded = Math.max(1, Math.round(mi));
  return {
    label: "The coast",
    headline,
    detail: `About ${rounded} ${rounded === 1 ? "mile" : "miles"} to the ocean`,
    note: "From the city center, as the crow flies",
  };
}

/** The traits we have data for, in display order. */
export function cityTraits(metrics) {
  return [weatherTrait(metrics), walkTrait(metrics), coastTrait(metrics)].filter(Boolean);
}
