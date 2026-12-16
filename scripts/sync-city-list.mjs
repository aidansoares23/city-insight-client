/**
 * Refreshes src/data/cities.json (slug, name, state for every city) from the live
 * public city list. The build reads that file to write sitemap.xml, so the build
 * itself never depends on the API being up.
 *
 * Run after adding or renaming cities:  npm run sync-cities
 * Costs nothing on Firestore: /api/cities is one cached document behind Vercel's CDN.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SOURCE = process.env.CITY_LIST_URL || "https://city-insight-client.vercel.app/api/cities?limit=1000";
const OUT = fileURLToPath(new URL("../src/data/cities.json", import.meta.url));

const res = await fetch(SOURCE, { headers: { accept: "application/json" } });
if (!res.ok) throw new Error(`City list request failed: HTTP ${res.status}`);
const body = await res.json();
const rows = Array.isArray(body) ? body : body.cities;
if (!Array.isArray(rows) || rows.length === 0) throw new Error("City list came back empty; not overwriting.");

const cities = rows
  .map(({ slug, name, state }) => ({ slug, name, state }))
  .filter((c) => c.slug && c.name)
  .sort((a, b) => a.slug.localeCompare(b.slug));

writeFileSync(OUT, `${JSON.stringify(cities, null, 2)}\n`);
console.log(`Wrote ${cities.length} cities to src/data/cities.json`);
