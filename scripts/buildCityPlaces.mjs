#!/usr/bin/env node
/**
 * Builds src/lib/city-places.json: counts of everyday places around each city's
 * center, from OpenStreetMap (Overpass). City Match uses them for the weekend and
 * pace questions; nothing here is read at runtime from a server.
 *
 *   node scripts/buildCityPlaces.mjs <cities.json> [--only slug,slug] [--refresh] [--campuses saved.json] [--dry-run]
 *
 * <cities.json> is the /api/cities response ({ cities: [{ slug, lat, lng }] }) or a
 * plain array. --campuses reuses a saved list of OSM universities ([{ name, lat, lng }])
 * instead of the slow statewide query. The file is saved after every city, and cities
 * already in it are skipped unless --refresh (or --only) asks for them. Existing entries for other cities are kept. Counts within a fixed
 * radius measure what's near the middle of town, not how big the city is.
 *
 * Fields per city:
 *   eat        restaurants, cafes and bars within 1.2 km of center (a walkable downtown)
 *   night      bars, pubs and clubs within 2.5 km
 *   culture    museums, galleries, theatres, arts centres and cinemas within 6 km
 *   play       playgrounds within 5 km
 *   parks      parks within 5 km
 *   peaks      named peaks within 25 km (hills and mountains close by)
 *   wild       nature reserves and trailheads within 25 km
 *   campus     nearest major university (name) and its distance in km, if within 15 km
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Another public instance can stand in when the main one is overloaded: OVERPASS_URL=...
const OVERPASS = process.env.OVERPASS_URL || "https://overpass-api.de/api/interpreter";
const UA = "city-insight-fixture-builder/1.0";
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../src/lib/city-places.json");
const SLEEP_MS = 4000; // Overpass is a shared free service: one city at a time, with a pause

// Four-year universities people move for. Matched against OSM names, statewide.
const CAMPUS_NAMES =
  "^(University of California|UC |California State University|Cal State|California State Polytechnic|California Polytechnic|" +
  "Stanford University|University of Southern California|San Diego State|San Jos[eé] State|San Francisco State|" +
  "Sonoma State|Fresno State|Sacramento State|Chico State|Santa Clara University|University of San Diego|" +
  "University of San Francisco|Loyola Marymount|Pepperdine|Chapman University|Pomona College|" +
  "Claremont McKenna|Harvey Mudd|University of the Pacific|California Institute of Technology)";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function overpass(query, tries = 6) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(OVERPASS, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": UA },
      body: "data=" + encodeURIComponent(query),
    });
    // A busy server can answer 200 with an HTML error page, so only JSON counts as an answer.
    if (res.ok && (res.headers.get("content-type") || "").includes("json")) return res.json();
    const wait = (i + 1) * 15000;
    console.warn(`  overpass ${res.status} ${res.headers.get("content-type")}; retrying in ${wait / 1000}s`);
    await sleep(wait);
  }
  throw new Error("Overpass kept failing");
}

function countsQuery(lat, lng) {
  const at = (r) => `(around:${r},${lat},${lng})`;
  return `[out:json][timeout:90];
nwr["amenity"~"^(restaurant|cafe|bar|pub|biergarten|ice_cream)$"]${at(1200)};out count;
nwr["amenity"~"^(bar|pub|nightclub|biergarten)$"]${at(2500)};out count;
(nwr["tourism"~"^(museum|gallery)$"]${at(6000)};nwr["amenity"~"^(theatre|arts_centre|cinema)$"]${at(6000)};);out count;
nwr["leisure"="playground"]${at(5000)};out count;
nwr["leisure"="park"]${at(5000)};out count;
node["natural"="peak"]["name"]${at(25000)};out count;
(nwr["leisure"="nature_reserve"]${at(25000)};node["highway"="trailhead"]${at(25000)};);out count;`;
}

const FIELDS = ["eat", "night", "culture", "play", "parks", "peaks", "wild"];

function haversineKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

async function campuses(savedPath) {
  let rows;
  if (savedPath) {
    rows = JSON.parse(fs.readFileSync(savedPath, "utf8"));
  } else {
    const q = `[out:json][timeout:120];
wr["amenity"="university"](32.5,-124.5,42.0,-114.1);out center tags;`;
    const data = await overpass(q);
    rows = data.elements.map((el) => ({ name: el.tags?.name, lat: el.lat ?? el.center?.lat, lng: el.lon ?? el.center?.lon }));
  }
  const pattern = new RegExp(CAMPUS_NAMES);
  const seen = new Map();
  for (const { name, lat, lng } of rows) {
    if (lat == null || !name || !pattern.test(name)) continue;
    // Skip satellites that carry a campus's name: extension offices, med centers, research parks.
    if (/(south|palm desert|health sciences) campus|campus south|at temecula|innovation|research park|extension|medical|health|center|agriculture|college of the law|online|global/i.test(name)) continue;
    if (!seen.has(name)) seen.set(name, { name, lat, lng });
  }
  return [...seen.values()];
}

function nearestCampus(city, list) {
  let best = null;
  for (const c of list) {
    const km = haversineKm(city, c);
    if (!best || km < best.km) best = { name: c.name, km };
  }
  return best && best.km <= 15 ? { name: best.name, km: Math.round(best.km * 10) / 10 } : null;
}

async function main() {
  const [input, ...rest] = process.argv.slice(2);
  if (!input) {
    console.error("usage: node scripts/buildCityPlaces.mjs <cities.json> [--only a,b] [--refresh] [--campuses saved.json] [--dry-run]");
    process.exit(1);
  }
  const dryRun = rest.includes("--dry-run");
  const refresh = rest.includes("--refresh");
  const onlyArg = rest[rest.indexOf("--only") + 1];
  const only = rest.includes("--only") && onlyArg ? new Set(onlyArg.split(",")) : null;

  const raw = JSON.parse(fs.readFileSync(input, "utf8"));
  const cities = (Array.isArray(raw) ? raw : raw.cities).filter((c) => c.lat != null && c.lng != null && (!only || only.has(c.slug)));
  const out = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : { source: "", cities: {} };
  const todo = cities.filter((c) => refresh || only || !out.cities[c.slug]);
  const save = () => {
    out.source = `OpenStreetMap contributors (ODbL), via Overpass; built ${new Date().toISOString().slice(0, 10)}`;
    out.cities = Object.fromEntries(Object.entries(out.cities).sort(([a], [b]) => a.localeCompare(b)));
    if (!dryRun) fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
  };

  console.log("campuses…");
  const campusArg = rest.includes("--campuses") ? rest[rest.indexOf("--campuses") + 1] : null;
  const campusList = await campuses(campusArg);
  console.log(`  ${campusList.length} campuses`);

  for (const [i, city] of todo.entries()) {
    await sleep(SLEEP_MS);
    let data;
    try {
      data = await overpass(countsQuery(city.lat, city.lng));
    } catch (err) {
      // Leave it out and keep going; a re-run picks up the cities still missing.
      console.warn(`[skip] ${city.slug}: ${err.message}`);
      continue;
    }
    const counts = data.elements.filter((e) => e.type === "count").map((e) => Number(e.tags?.total ?? 0));
    if (counts.length !== FIELDS.length) throw new Error(`${city.slug}: expected ${FIELDS.length} counts, got ${counts.length}`);
    const row = Object.fromEntries(FIELDS.map((f, k) => [f, counts[k]]));
    row.campus = nearestCampus(city, campusList);
    out.cities[city.slug] = row;
    save();
    console.log(`[${i + 1}/${todo.length}] ${city.slug} ${FIELDS.map((f) => `${f}=${row[f]}`).join(" ")}${row.campus ? ` campus=${row.campus.name} ${row.campus.km}km` : ""}`);
  }

  console.log(dryRun ? "[dry-run] not written" : `wrote ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
