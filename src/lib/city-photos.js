/**
 * Static photo manifest for city gallery sections.
 *
 * To add photos for a city:
 *   1. Drop image files into /public/city-photos/{slug}/  (e.g. 1.jpg, 2.jpg …)
 *   2. Add an entry below mapping the slug to an array of public paths.
 *
 * Example:
 *   "redding-ca": [
 *     "/city-photos/redding-ca/1.jpg",
 *     "/city-photos/redding-ca/2.jpg",
 *   ],
 */
const CITY_PHOTOS = {
  "santa-barbara-ca": [
    "/city-photos/santa-barbara-ca/gerson-repreza-88_Wt6-3PA8-unsplash.webp",
    "/city-photos/santa-barbara-ca/sean-mullowney-3BgUBmDKwiI-unsplash.webp",
    "/city-photos/santa-barbara-ca/clay-banks-b6Bs19onFtY-unsplash.webp",
    "/city-photos/santa-barbara-ca/harrison-lin-2OajIB8ustA-unsplash.webp",
    "/city-photos/santa-barbara-ca/land-o-lakes-inc-iVINr8-ZFmY-unsplash.webp",
  ],
};

/**
 * Lead photos (one per city) for tiles, the home page and the city page banner.
 * Wikimedia Commons photos are stored as commons-1600.webp / commons-640.webp and MUST keep
 * their credit: artist, license and a link to the source page (CC BY / BY-SA require attribution).
 * To add one, drop the two files in /public/city-photos/{slug}/ and add a credit entry here.
 * Cities without a photo show <CityArt> instead (components/city/CityArt.jsx).
 */
const COMMONS_CREDITS = {
  "los-angeles-ca": { artist: "Junkyardsparkle", license: "CC0", licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", source: "https://commons.wikimedia.org/wiki/File:Dodger_Stadium_field_from_upper_deck_2015-10-04.jpg" },
  "san-diego-ca": { artist: "Visitor7", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Gaslamp_Quarter,_San_Diego-1.jpg" },
  "san-jose-ca": { artist: "XAtsukex", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:Downtown_san_jose_south_market_st.jpg" },
  "san-francisco-ca": { artist: "Christian Mehlf\u00fchrer, User:Chmehl", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:GoldenGateBridge_BakerBeach_MC.jpg" },
  "fresno-ca": { artist: "Bobak Ha'Eri", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:2009-0725-CA-FresnoSantaFeStation_(cropped).jpg" },
  "sacramento-ca": { artist: "Coolcaesar", license: "CC BY-SA 3.0", licenseUrl: "http://creativecommons.org/licenses/by-sa/3.0/", source: "https://commons.wikimedia.org/wiki/File:Californiastatecapitol.jpg" },
  "long-beach-ca": { artist: "Geographer (en.wikipedia)", license: "CC BY 2.5", licenseUrl: "https://creativecommons.org/licenses/by/2.5", source: "https://commons.wikimedia.org/wiki/File:Downtown_Long_Beach.jpg" },
  "oakland-ca": { artist: "Dllu", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:Eastern_Span_of_the_San_Francisco-Oakland_Bay_Bridge_at_night,_seen_from_Yerba_Buena_Island.jpg" },
  "bakersfield-ca": { artist: "Bobak Ha'Eri", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:2009-0726-CA-Bakersfield-FoxTheater.jpg" },
  "anaheim-ca": { artist: "mtungate", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0", source: "https://commons.wikimedia.org/wiki/File:AnaheimPanorama.jpg" },
  "stockton-ca": { artist: "LPS.1", license: "CC0", licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", source: "https://commons.wikimedia.org/wiki/File:Downtown_Stockton_California_(cropped).jpg" },
  "riverside-ca": { artist: "Qwerty510 (en.wikipedia)", license: "Public domain", licenseUrl: null, source: "https://commons.wikimedia.org/wiki/File:RiversideCA_VictoriaAve.jpg" },
  "santa-ana-ca": { artist: "Charlie Nguyen", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0", source: "https://commons.wikimedia.org/wiki/File:Santa_Ana_Station_(cropped).jpg" },
  "irvine-ca": { artist: "Ganeshk", license: "CC BY-SA 2.5", licenseUrl: "https://creativecommons.org/licenses/by-sa/2.5", source: "https://commons.wikimedia.org/wiki/File:OC_Great_Park_Balloon_Ride_070714.jpg" },
  "chula-vista-ca": { artist: "Roman Eugeniusz", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Chula_Vista,_CA,_USA_-_panoramio_(77).jpg" },
  "santa-clarita-ca": { artist: "Jkinsocal", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Santa_Clarita_Overlook.jpg" },
  "fremont-ca": { artist: "King of Hearts", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Mission_San_Jose_April_2011_001.jpg" },
  "san-bernardino-ca": { artist: "Amerique", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Pfau_Library.JPG" },
  "modesto-ca": { artist: "Carl Skaggs", license: "Public domain", licenseUrl: null, source: "https://commons.wikimedia.org/wiki/File:Modesto_Arch_(cropped).JPG" },
  "fontana-ca": { artist: "Nandaro", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Fontana_CA_(2013)_03_(cropped).JPG" },
  "moreno-valley-ca": { artist: "Livingdead90", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:%27M%27_from_RCC_(cropped).JPG" },
  "oxnard-ca": { artist: "Fettlemap", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Strawberry_field.jpg" },
  "huntington-beach-ca": { artist: "Don Ramey Logan", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:HB_Pier_Photo_Don_Ramey_Logan.jpg" },
  "glendale-ca": { artist: "Unknown", license: "Public domain", licenseUrl: null, source: "https://commons.wikimedia.org/wiki/File:Glendale_California_From_Forest_Lawn.jpg" },
};

const LEAD_OVERRIDES = {
  "santa-barbara-ca": {
    src: "/city-photos/santa-barbara-ca/gerson-repreza-88_Wt6-3PA8-unsplash.webp",
    small: "/city-photos/santa-barbara-ca/gerson-repreza-88_Wt6-3PA8-unsplash.webp",
    credit: { artist: "Gerson Repreza", license: "Unsplash License", licenseUrl: "https://unsplash.com/license", source: "https://unsplash.com/" },
  },
};

/**
 * The city's lead photo, or null when it has none.
 * @param {string} slug
 * @returns {{ src: string, small: string, credit: { artist: string, license: string, licenseUrl: string|null, source: string } } | null}
 */
export function getCityPhoto(slug) {
  if (LEAD_OVERRIDES[slug]) return LEAD_OVERRIDES[slug];
  const credit = COMMONS_CREDITS[slug];
  if (!credit) return null;
  return { src: `/city-photos/${slug}/commons-1600.webp`, small: `/city-photos/${slug}/commons-640.webp`, credit };
}

/** Slugs of every city with a lead photo. */
export const CITIES_WITH_PHOTOS = [...Object.keys(LEAD_OVERRIDES), ...Object.keys(COMMONS_CREDITS)];

/**
 * Returns the array of photo paths for a given city slug,
 * or an empty array if none have been configured.
 * @param {string} slug
 * @returns {string[]}
 */
export function getCityPhotos(slug) {
  return CITY_PHOTOS[slug] ?? [];
}

/** Every lead photo's credit, sorted by city, for the credits list. */
export function listPhotoCredits() {
  return CITIES_WITH_PHOTOS.map((slug) => ({ slug, credit: getCityPhoto(slug).credit })).sort((a, b) =>
    a.slug.localeCompare(b.slug),
  );
}
