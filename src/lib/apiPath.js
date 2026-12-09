/**
 * Tagged template for API paths: apiPath`/cities/${slug}/reviews`.
 *
 * Each interpolated value is URL-encoded so it stays a single path segment. Without
 * this, a crafted page URL like /cities/..%2Fme%3F/review decodes to the slug "../me?"
 * and turns `/cities/${slug}/reviews/me` into DELETE /api/me (the account), sent with
 * the victim's cookie and CSRF header. Empty, "." and ".." values are refused outright,
 * since browsers resolve those segments even when encoded.
 */
export function apiPath(strings, ...values) {
  return strings.reduce((out, part, i) => {
    if (i === values.length) return out + part;
    const value = String(values[i] ?? "");
    if (value === "" || value === "." || value === "..") {
      throw new Error(`apiPath: unsafe path segment ${JSON.stringify(value)}`);
    }
    return out + part + encodeURIComponent(value);
  }, "");
}

/** City slugs look like "san-luis-obispo-ca". Mirrors SLUG_RE in the server's lib/slugs.js. */
const CITY_SLUG_RE = /^[a-z0-9-]{3,50}$/;

/** Whether a slug from the URL can name a real city. */
export function isCitySlug(slug) {
  return typeof slug === "string" && CITY_SLUG_RE.test(slug);
}
