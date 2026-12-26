/**
 * Makes the phone-sized banner (commons-1000.webp) from each city's commons-1600.webp.
 *
 *   npm run banner-photos            only cities that don't have one yet
 *   npm run banner-photos -- --all   remake every one (after replacing a lead photo)
 */
import sharp from "sharp";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const PHOTOS = fileURLToPath(new URL("../public/city-photos", import.meta.url));
const all = process.argv.includes("--all");

let made = 0;
for (const slug of readdirSync(PHOTOS)) {
  const source = join(PHOTOS, slug, "commons-1600.webp");
  const target = join(PHOTOS, slug, "commons-1000.webp");
  if (!existsSync(source) || (existsSync(target) && !all)) continue;
  await sharp(source).resize({ width: 1000, withoutEnlargement: true }).webp({ quality: 75 }).toFile(target);
  made += 1;
}
console.log(`Made ${made} banner photo(s).`);
