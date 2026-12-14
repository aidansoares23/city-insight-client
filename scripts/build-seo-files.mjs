/**
 * Runs after `vite build`: writes dist/sitemap.xml and dist/robots.txt from the
 * committed city list (src/data/cities.json, refreshed by `npm run sync-cities`).
 * Set VITE_SITE_URL to build for another domain.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildRobotsTxt, buildSitemapXml, normalizeSiteUrl } from "../src/lib/seo.js";

const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const siteUrl = normalizeSiteUrl(process.env.VITE_SITE_URL);
const cities = JSON.parse(readFileSync(root("src/data/cities.json"), "utf8"));

writeFileSync(root("dist/sitemap.xml"), buildSitemapXml({ siteUrl, cities }));
writeFileSync(root("dist/robots.txt"), buildRobotsTxt({ siteUrl }));
console.log(`sitemap.xml (${cities.length} cities) and robots.txt written for ${siteUrl}`);
