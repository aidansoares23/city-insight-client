import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { canonicalUrl } from "@/lib/seo";

/** Finds or creates `<meta name|property=key>` / `<link rel=key>` in <head>. */
function headTag(kind, attr, key) {
  let el = document.head.querySelector(`${kind}[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement(kind);
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  return el;
}

// The defaults index.html ships, read once and restored when a page with its own description unmounts.
let defaults = null;
function siteDefaults() {
  defaults ??= {
    description: document.head.querySelector('meta[name="description"]')?.content ?? "",
    ogDescription: document.head.querySelector('meta[property="og:description"]')?.content ?? "",
  };
  return defaults;
}

/**
 * Sets the page's head tags while mounted:
 * - `document.title` to `"{title} | City Insight"` (the home page passes null and keeps the default);
 * - canonical URL and og:url: this path on the production origin, without query string;
 * - og:title, and the description and og:description when `description` is given;
 * - `<meta name="robots" content="noindex">` when `noindex` is true (private and error pages).
 * On unmount the description goes back to the site default and noindex is removed.
 *
 * @param {string|null} title
 * @param {{ description?: string, noindex?: boolean }} [options]
 */
export function usePageTitle(title, { description, noindex = false } = {}) {
  const { pathname } = useLocation();

  useEffect(() => {
    if (title) document.title = `${title} | City Insight`;
    const url = canonicalUrl(import.meta.env.VITE_SITE_URL, pathname);
    headTag("link", "rel", "canonical").setAttribute("href", url);
    headTag("meta", "property", "og:url").setAttribute("content", url);
    headTag("meta", "property", "og:title").setAttribute("content", document.title);

    return () => {
      if (title) document.title = "City Insight";
    };
  }, [title, pathname]);

  useEffect(() => {
    if (!description) return;
    const { description: siteDescription, ogDescription } = siteDefaults();
    headTag("meta", "name", "description").setAttribute("content", description);
    headTag("meta", "property", "og:description").setAttribute("content", description);
    return () => {
      headTag("meta", "name", "description").setAttribute("content", siteDescription);
      headTag("meta", "property", "og:description").setAttribute("content", ogDescription);
    };
  }, [description]);

  useEffect(() => {
    if (!noindex) return;
    headTag("meta", "name", "robots").setAttribute("content", "noindex");
    return () => document.head.querySelector('meta[name="robots"]')?.remove();
  }, [noindex]);
}
