/**
 * Product analytics events, named once here (taxonomy and reasons:
 * docs/commercialization/06-analytics.md in the workspace).
 *
 * The file name avoids "analytics", "track" and similar words on purpose: ad and
 * tracker blockers refuse script URLs containing them, and a blocked chunk crashes
 * every page that imports it.
 *
 * `track()` sends nothing until a provider is connected with `setAnalyticsSink()`;
 * no provider is connected yet. Every event has a fixed list of properties of fixed
 * types, and anything else is dropped before it leaves this file, so no free text
 * (questions, reviews, searches), emails or incomes can reach a provider by accident.
 */

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Property types: each checks a value and returns the cleaned value, or undefined to drop it. */
const TYPES = {
  slug: (v) => (typeof v === "string" && v.length <= 64 && SLUG.test(v) ? v : undefined),
  // Several slugs, sorted so "a vs b" and "b vs a" count as one comparison.
  slugs: (v) => {
    if (!Array.isArray(v)) return undefined;
    const ok = [...new Set(v)].filter((s) => typeof s === "string" && SLUG.test(s)).sort();
    return ok.length ? ok.join(",").slice(0, 200) : undefined;
  },
  count: (v) => (Number.isInteger(v) && v >= 0 && v < 100_000 ? v : undefined),
  bool: (v) => (typeof v === "boolean" ? v : undefined),
  method: (v) => (["copy", "native"].includes(v) ? v : undefined),
};

/** Every event and its allowed properties. Add here first; anything not listed is never sent. */
export const EVENTS = Object.freeze({
  city_viewed: { city: "slug" },
  city_searched: { results: "count", length: "count" },
  city_search_no_results: { length: "count" },
  comparison_started: { count: "count" },
  comparison_completed: { cities: "slugs", count: "count" },
  city_match_started: {},
  city_match_completed: { results: "count" },
  recommendation_selected: { city: "slug", rank: "count" },
  review_started: { city: "slug", is_edit: "bool" },
  review_submitted: { city: "slug", is_edit: "bool" },
  favorite_added: { city: "slug" },
  ask_question_submitted: {},
  city_shared: { city: "slug", method: "method" },
  plan_started: {},
  plan_completed: { cities: "count", fallback: "bool" },
  plan_city_opened: { city: "slug", rank: "count" },
  // Defined for features that don't exist yet; nothing calls these today.
  affordability_calculator_completed: { cities: "count" },
  relocation_report_previewed: {},
  relocation_report_purchased: {},
  partner_link_clicked: { city: "slug" },
});

/**
 * Keeps only the properties an event allows, with valid values.
 * @returns {object|null} null for an unknown event
 */
export function cleanEvent(name, props = {}) {
  const spec = Object.hasOwn(EVENTS, name) ? EVENTS[name] : null;
  if (!spec) return null;
  const out = {};
  for (const [key, type] of Object.entries(spec)) {
    const value = TYPES[type](props?.[key]);
    if (value !== undefined) out[key] = value;
  }
  return out;
}

let sink = null;

/** Connects a provider: `fn(name, props)` receives only cleaned events. Pass null to disconnect. */
export function setAnalyticsSink(fn) {
  sink = typeof fn === "function" ? fn : null;
}

/** Records an event. Never throws: analytics must not break the page. */
export function track(name, props) {
  const clean = cleanEvent(name, props);
  if (!clean) {
    if (import.meta.env?.DEV) console.warn(`analytics: unknown event "${name}"`);
    return;
  }
  if (!sink) return;
  try {
    sink(name, clean);
  } catch {
    // A provider failure stays out of the app.
  }
}
