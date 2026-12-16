import { describe, it, expect } from "vitest";
import {
  buildRobotsTxt,
  buildSitemapXml,
  canonicalUrl,
  cityMetaDescription,
  DEFAULT_SITE_URL,
} from "./seo";
import cities from "../data/cities.json";

describe("canonicalUrl", () => {
  it("drops the query string, hash and trailing slash", () => {
    expect(canonicalUrl("https://x.app/", "/cities?sort=rent#top")).toBe("https://x.app/cities");
    expect(canonicalUrl("https://x.app", "/cities/redding-ca/")).toBe("https://x.app/cities/redding-ca");
  });

  it("keeps the root as a single slash and falls back to the default site", () => {
    expect(canonicalUrl("https://x.app", "/")).toBe("https://x.app/");
    expect(canonicalUrl(undefined, "/methodology")).toBe(`${DEFAULT_SITE_URL}/methodology`);
  });
});

describe("buildSitemapXml", () => {
  it("lists the static pages and every city page once, as absolute URLs", () => {
    const xml = buildSitemapXml({ siteUrl: "https://x.app", cities: [{ slug: "redding-ca" }, { slug: "redding-ca" }] });
    expect(xml).toContain("<loc>https://x.app/</loc>");
    expect(xml).toContain("<loc>https://x.app/methodology</loc>");
    expect(xml.match(/redding-ca/g)).toHaveLength(1);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
  });

  it("skips anything that isn't a valid slug", () => {
    const xml = buildSitemapXml({ siteUrl: "https://x.app", cities: [{ slug: "ok-ca" }, { slug: "<bad>" }, { slug: "../x" }] });
    expect(xml).toContain("/cities/ok-ca");
    expect(xml).not.toContain("bad");
    expect(xml).not.toContain("../");
  });

  it("refuses to build without cities, so a broken city list fails the build loudly", () => {
    expect(() => buildSitemapXml({ siteUrl: "https://x.app", cities: [] })).toThrow();
  });

  it("covers every city in the committed list", () => {
    const xml = buildSitemapXml({ cities });
    expect(cities.length).toBeGreaterThan(100);
    expect(xml.match(/<url>/g)).toHaveLength(cities.length + 5);
  });
});

describe("buildRobotsTxt", () => {
  it("blocks private pages and points at the sitemap", () => {
    const txt = buildRobotsTxt({ siteUrl: "https://x.app/" });
    expect(txt).toContain("Disallow: /admin");
    // Crawlers need /api to render city pages.
    expect(txt).not.toContain("/api");
    expect(txt).toContain("Sitemap: https://x.app/sitemap.xml");
    expect(txt).not.toMatch(/Disallow: \/\s*$/m);
  });
});

describe("cityMetaDescription", () => {
  it("uses the numbers it has", () => {
    const d = cityMetaDescription(
      { name: "San Luis Obispo", state: "CA" },
      { medianRent: 1965.4, comfortableDays: 301, oceanMiles: 8.6 },
    );
    expect(d).toBe(
      "San Luis Obispo, CA: median rent $1,965, 301 comfortable days a year, 9 miles from the ocean. Safety, weather, things to do and reviews from locals, from public data.",
    );
    expect(d.length).toBeLessThanOrEqual(170);
  });

  it("reads naturally with missing data", () => {
    expect(cityMetaDescription({ name: "Fresno", state: "CA" }, { medianRent: null })).toBe(
      "Fresno, CA. Safety, weather, things to do and reviews from locals, from public data.",
    );
    expect(cityMetaDescription({ name: "Malibu", state: "CA" }, { oceanMiles: 0.2 })).toContain("on the coast");
  });
});
