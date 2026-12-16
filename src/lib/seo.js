/**
 * Search and sharing metadata, as pure functions. Used by the app (per-page head
 * tags, see hooks/usePageTitle.jsx) and by scripts/build-seo-files.mjs (sitemap.xml
 * and robots.txt at build time), so nothing here may read import.meta.env or the DOM.
 */

/** Production origin. Change it here (and in index.html's og:image) when a custom domain is added. */
export const DEFAULT_SITE_URL = "https://city-insight-client.vercel.app";

/** Public pages worth listing in the sitemap, besides one per city. */
export const STATIC_INDEXABLE_PATHS = ["/", "/cities", "/compare", "/quiz", "/methodology"];

/**
 * Private or per-user pages crawlers should skip. Never add /api/: Google renders city
 * pages by running the app, which loads the city's data from /api, so blocking it would
 * leave the rendered pages empty.
 */
export const DISALLOWED_PATHS = ["/admin", "/account", "/login", "/cities/*/review"];

/** "https://x.app/" -> "https://x.app" */
export function normalizeSiteUrl(siteUrl) {
  return String(siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, "");
}

/** Absolute URL for a path, without query string or hash (the canonical form). */
export function canonicalUrl(siteUrl, pathname) {
  const path = String(pathname || "/").split(/[?#]/)[0] || "/";
  const clean = path.length > 1 ? path.replace(/\/+$/, "") : path;
  return `${normalizeSiteUrl(siteUrl)}${clean.startsWith("/") ? clean : `/${clean}`}`;
}

const XML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
const escapeXml = (s) => String(s).replace(/[&<>"']/g, (c) => XML_ESCAPES[c]);

/** Slugs a city page can have (same rule the router and API use). */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * sitemap.xml for the static pages plus every city page.
 * @param {{ siteUrl?: string, cities: { slug: string }[] }} options
 */
export function buildSitemapXml({ siteUrl, cities }) {
  if (!Array.isArray(cities) || cities.length === 0) {
    throw new Error("buildSitemapXml: no cities; refusing to write a sitemap without city pages");
  }
  const cityPaths = cities.map((c) => c.slug).filter((slug) => SLUG.test(slug)).map((slug) => `/cities/${slug}`);
  const paths = [...new Set([...STATIC_INDEXABLE_PATHS, ...cityPaths])];
  const urls = paths.map((p) => `  <url><loc>${escapeXml(canonicalUrl(siteUrl, p))}</loc></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** robots.txt: allow everything public, skip private pages, point at the sitemap. */
export function buildRobotsTxt({ siteUrl }) {
  const disallow = DISALLOWED_PATHS.map((p) => `Disallow: ${p}`).join("\n");
  return `User-agent: *\n${disallow}\n\nSitemap: ${normalizeSiteUrl(siteUrl)}/sitemap.xml\n`;
}

const money = (n) => `$${Math.round(n).toLocaleString("en-US")}`;

/**
 * A city page's meta description, from whatever numbers it has (all optional).
 * Stays under ~160 characters so search results don't cut it off mid-number.
 * @param {{ name?: string, state?: string }} city
 * @param {{ medianRent?: number, comfortableDays?: number, oceanMiles?: number }} [metrics]
 */
export function cityMetaDescription(city, metrics = {}) {
  const place = [city?.name, city?.state].filter(Boolean).join(", ") || "this city";
  const facts = [];
  if (Number.isFinite(metrics?.medianRent) && metrics.medianRent > 0) facts.push(`median rent ${money(metrics.medianRent)}`);
  if (Number.isFinite(metrics?.comfortableDays)) facts.push(`${Math.round(metrics.comfortableDays)} comfortable days a year`);
  if (Number.isFinite(metrics?.oceanMiles)) {
    facts.push(metrics.oceanMiles < 1 ? "on the coast" : `${Math.round(metrics.oceanMiles)} miles from the ocean`);
  }
  const lead = facts.length ? `${place}: ${facts.join(", ")}.` : `${place}.`;
  return `${lead} Safety, weather, things to do and reviews from locals, from public data.`;
}
