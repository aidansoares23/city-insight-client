import manifest from "./city-photo-manifest.json";

/**
 * City photos, all self-hosted under /public/city-photos/{slug}/.
 *
 * Lead photo (one per city), in three widths: commons-640.webp for tiles, commons-1000.webp for the city
 * page banner on phones (made by `npm run banner-photos`) and commons-1600.webp for it on wider screens. Gallery photos: g1.webp, g2.webp, ... shown in the city page's Photos section.
 *
 * Every photo keeps its credit (artist, license, license link, source page) in city-photo-manifest.json:
 * CC BY / BY-SA require attribution. Cities without a lead show <CityArt> instead (components/city/CityArt.jsx).
 *
 * @typedef {{ artist: string, license: string, licenseUrl: string|null, source: string }} PhotoCredit
 */
const LEAD_CREDITS = manifest.leads;
const GALLERIES = manifest.galleries;

/**
 * The city's lead photo, or null when it has none.
 * @param {string} slug
 * @returns {{ src: string, medium: string, small: string, credit: PhotoCredit } | null}
 */
export function getCityPhoto(slug) {
  const credit = LEAD_CREDITS[slug];
  if (!credit) return null;
  const dir = `/city-photos/${slug}`;
  return { src: `${dir}/commons-1600.webp`, medium: `${dir}/commons-1000.webp`, small: `${dir}/commons-640.webp`, credit };
}

/** Slugs of every city with a lead photo. */
export const CITIES_WITH_PHOTOS = Object.keys(LEAD_CREDITS);

/**
 * The city's gallery photos, or an empty array when it has none.
 * @param {string} slug
 * @returns {{ src: string, credit: PhotoCredit }[]}
 */
export function getCityPhotos(slug) {
  return GALLERIES[slug] ?? [];
}

/**
 * Every photo's credit grouped by city (lead first, then gallery), sorted by city, for the credits list.
 * @returns {{ slug: string, credits: PhotoCredit[] }[]}
 */
export function listPhotoCredits() {
  const slugs = [...new Set([...CITIES_WITH_PHOTOS, ...Object.keys(GALLERIES)])].sort();
  return slugs.map((slug) => {
    const all = [LEAD_CREDITS[slug], ...getCityPhotos(slug).map((p) => p.credit)].filter(Boolean);
    // A gallery can hold the old lead photo, so drop repeats of the same source.
    const credits = all.filter((c, i) => all.findIndex((o) => o.source === c.source) === i);
    return { slug, credits };
  });
}
