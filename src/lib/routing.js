import { prettyCityFromSlug } from "@/lib/cities";

/**
 * Validates a return-to URL, allowing only internal relative app routes.
 * Rejects non-strings, absolute URLs, protocol-relative URLs (`//`) and backslashes
 * to prevent open-redirect attacks via router state.
 * @param {unknown} value
 * @returns {string|null}
 */
export function safeReturnTo(value) {
  if (typeof value !== "string") return null;
  if (!value.startsWith("/")) return null;
  if (value.startsWith("//")) return null;
  // Browsers read "/\evil.com" as "//evil.com".
  if (value.includes("\\")) return null;
  return value;
}

/**
 * Router state for a link or redirect to /login, so signing in returns to the
 * current page (path, query and hash). Pass `hash` to point at a section instead,
 * e.g. "#reviews" after a signed-out reaction. Returns undefined on /login itself,
 * so the login page keeps whatever destination it already had.
 * @param {{ pathname: string, search?: string, hash?: string }} location
 * @param {{ hash?: string }} [options]
 */
export function loginState(location, { hash } = {}) {
  if (!location?.pathname || location.pathname === "/login") return undefined;
  return { returnTo: `${location.pathname}${location.search ?? ""}${hash ?? location.hash ?? ""}` };
}

/** Page names as the nav shows them. */
const PAGE_LABELS = {
  "/": "the home page",
  "/account": "your account",
  "/cities": "Explore",
  "/compare": "Compare",
  "/quiz": "City Match",
  "/your-city": "Your city",
  "/ask": "Ask",
  "/methodology": "How it works",
  "/privacy": "the privacy policy",
  "/terms": "the terms",
  "/admin": "the admin page",
};

/** City page sections (the #anchors in its section nav), as a phrase built around the city name. */
const CITY_SECTIONS = {
  like: (city) => `what ${city} is like`,
  numbers: (city) => `the numbers for ${city}`,
  locals: (city) => `locals vs data for ${city}`,
  photos: (city) => `photos of ${city}`,
  location: (city) => `the map of ${city}`,
  "things-to-do": (city) => `things to do in ${city}`,
  reviews: (city) => `reviews of ${city}`,
};

/** "redding-ca" → "Redding, CA"; anything a slug can't contain is dropped first. */
function cityName(rawSlug) {
  let slug = rawSlug;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {
    // Malformed %-escape: fall through and strip it below.
  }
  return prettyCityFromSlug(slug.replace(/[^a-z0-9-]/gi, ""));
}

/**
 * Where a return-to path leads, in words, for "You'll go to …" and "Continue to …".
 * Ignores the query string; uses a city page's #section when it knows it.
 * @param {string} path e.g. "/cities/redding-ca#reviews"
 * @returns {string} e.g. "reviews of Redding, CA"
 */
export function friendlyReturnTo(path) {
  if (typeof path !== "string" || !path) return "where you left off";
  const [beforeHash, hash = ""] = path.split("#");
  const pathname = beforeHash.split("?")[0].replace(/\/+$/, "") || "/";

  if (PAGE_LABELS[pathname]) return PAGE_LABELS[pathname];

  const review = pathname.match(/^\/cities\/([^/]+)\/review$/);
  if (review) return `your review of ${cityName(review[1])}`;

  const city = pathname.match(/^\/cities\/([^/]+)$/);
  if (city) {
    const name = cityName(city[1]);
    return CITY_SECTIONS[hash]?.(name) ?? name;
  }

  return "where you left off";
}
