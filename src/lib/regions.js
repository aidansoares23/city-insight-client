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
