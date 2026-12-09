/**
 * California regions by county, the way people talk about them ("the Bay Area",
 * "the Inland Empire"). Explicit, never guessed: an unknown county gets null.
 */
const REGION_BY_COUNTY = {
  "Alameda County": "Bay Area",
  "Contra Costa County": "Bay Area",
  "San Francisco County": "Bay Area",
  "San Mateo County": "Bay Area",
  "Santa Clara County": "Bay Area",
  "Solano County": "Bay Area",
  "Sonoma County": "Bay Area",
  "Sacramento County": "Sacramento area",
  "Placer County": "Sacramento area",
  "Yolo County": "Sacramento area",
  "Butte County": "North State",
  "Shasta County": "North State",
  "Fresno County": "Central Valley",
  "Kern County": "Central Valley",
  "San Joaquin County": "Central Valley",
  "Stanislaus County": "Central Valley",
  "Tulare County": "Central Valley",
  "Monterey County": "Central Coast",
  "San Luis Obispo County": "Central Coast",
  "Santa Barbara County": "Central Coast",
  "Ventura County": "Ventura County",
  "Los Angeles County": "Los Angeles",
  "Orange County": "Orange County",
  "Riverside County": "Inland Empire",
  "San Bernardino County": "Inland Empire",
  "San Diego County": "San Diego",
};

/** The region a county belongs to, or null if we don't know it. */
export function regionForCounty(countyName) {
  return REGION_BY_COUNTY[countyName] ?? null;
}

/**
 * Explore's regions, north to south (the order a map of California reads),
 * each with one plain line on where it is (geography only: no verdicts) and,
 * where the full name is long, a shorter tab label.
 */
export const REGION_INFO = [
  { name: "North State", blurb: "The top of the Sacramento Valley, in the shadow of Mount Shasta and Lassen." },
  { name: "Sacramento area", tab: "Sacramento", blurb: "The capital and its suburbs, between the Delta and the Sierra foothills." },
  { name: "Bay Area", blurb: "The cities ringing San Francisco Bay, from the North Bay down to Silicon Valley." },
  { name: "Central Valley", blurb: "Farm country and its cities, from Stockton south to Bakersfield." },
  { name: "Central Coast", blurb: "Between the coastal mountains and the Pacific, from Salinas to Santa Barbara." },
  { name: "Ventura County", tab: "Ventura", blurb: "Beaches, farmland and suburbs just northwest of Los Angeles." },
  { name: "Los Angeles", blurb: "LA County: the city itself, its valleys, and the dozens of cities around it." },
  { name: "Orange County", blurb: "Between LA and San Diego, from the beach towns to the planned suburbs inland." },
  { name: "Inland Empire", blurb: "Riverside and San Bernardino counties, east of LA toward the desert." },
  { name: "San Diego", blurb: "The southern coast and its inland valleys, up to the Mexican border." },
];
