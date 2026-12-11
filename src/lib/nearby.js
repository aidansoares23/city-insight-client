/**
 * "Getting away": the nearest national parks, theme parks, ski areas and airports
 * to a city, from a short hand-picked list with coordinates (visitor centers, main
 * gates, base lodges, terminals). Distances are straight-line miles, worked out in
 * the browser from the city's lat/lng; no data sync or API call.
 *
 * Straight-line on purpose: a wrong drive time is worse than an honest distance.
 */

/** @typedef {{ name: string, short?: string, lat: number, lng: number, hub?: boolean }} Place */

/** @type {Record<string, Place[]>} */
export const PLACES = {
  nationalParks: [
    { name: "Yosemite", lat: 37.7456, lng: -119.5936 },
    { name: "Sequoia", lat: 36.5647, lng: -118.773 },
    { name: "Kings Canyon", lat: 36.7466, lng: -118.9696 },
    { name: "Joshua Tree", lat: 34.1355, lng: -116.0538 },
    { name: "Death Valley", lat: 36.4617, lng: -116.8668 },
    { name: "Redwood", lat: 41.2862, lng: -124.0917 },
    { name: "Lassen Volcanic", lat: 40.437, lng: -121.534 },
    { name: "Pinnacles", lat: 36.4906, lng: -121.1825 },
    { name: "Channel Islands", short: "Channel Islands (by boat)", lat: 34.2486, lng: -119.2665 },
    { name: "Crater Lake", short: "Crater Lake, OR", lat: 42.9446, lng: -122.109 },
  ],
  themeParks: [
    { name: "Disneyland", lat: 33.8121, lng: -117.919 },
    { name: "Universal Studios Hollywood", lat: 34.1381, lng: -118.3534 },
    { name: "Knott's Berry Farm", lat: 33.8443, lng: -117.9989 },
    { name: "Six Flags Magic Mountain", lat: 34.4253, lng: -118.5972 },
    { name: "SeaWorld San Diego", lat: 32.7647, lng: -117.2266 },
    { name: "Legoland California", lat: 33.1265, lng: -117.3115 },
    { name: "California's Great America", lat: 37.3979, lng: -121.9746 },
    { name: "Six Flags Discovery Kingdom", lat: 38.1386, lng: -122.2331 },
    { name: "Santa Cruz Beach Boardwalk", lat: 36.9644, lng: -122.0177 },
  ],
  skiAreas: [
    { name: "Palisades Tahoe", lat: 39.197, lng: -120.2357 },
    { name: "Heavenly", lat: 38.9353, lng: -119.94 },
    { name: "Kirkwood", lat: 38.6847, lng: -120.0653 },
    { name: "Mammoth Mountain", lat: 37.6308, lng: -119.0326 },
    { name: "China Peak", lat: 37.2361, lng: -119.1567 },
    { name: "Big Bear", lat: 34.2364, lng: -116.8897 },
    { name: "Mountain High", lat: 34.3767, lng: -117.6917 },
    { name: "Mt. Shasta Ski Park", lat: 41.32, lng: -122.205 },
  ],
  airports: [
    { name: "Los Angeles", short: "LAX", lat: 33.9416, lng: -118.4085, hub: true },
    { name: "San Francisco", short: "SFO", lat: 37.6213, lng: -122.379, hub: true },
    { name: "San Diego", short: "SAN", lat: 32.7338, lng: -117.1933, hub: true },
    { name: "San Jose", short: "SJC", lat: 37.3639, lng: -121.9289, hub: true },
    { name: "Oakland", short: "OAK", lat: 37.7126, lng: -122.2197, hub: true },
    { name: "Sacramento", short: "SMF", lat: 38.6951, lng: -121.5908, hub: true },
    { name: "Orange County", short: "SNA", lat: 33.6762, lng: -117.8675, hub: true },
    { name: "Burbank", short: "BUR", lat: 34.2006, lng: -118.3587, hub: true },
    { name: "Ontario", short: "ONT", lat: 34.056, lng: -117.6012, hub: true },
    { name: "Long Beach", short: "LGB", lat: 33.8177, lng: -118.1516 },
    { name: "Fresno", short: "FAT", lat: 36.7762, lng: -119.7181 },
    { name: "Palm Springs", short: "PSP", lat: 33.8297, lng: -116.5067 },
    { name: "Santa Barbara", short: "SBA", lat: 34.4262, lng: -119.8401 },
    { name: "San Luis Obispo", short: "SBP", lat: 35.2368, lng: -120.6424 },
    { name: "Redding", short: "RDD", lat: 40.509, lng: -122.2934 },
    { name: "Bakersfield", short: "BFL", lat: 35.4336, lng: -119.0568 },
    { name: "Monterey", short: "MRY", lat: 36.587, lng: -121.843 },
    { name: "Santa Rosa", short: "STS", lat: 38.509, lng: -122.8128 },
  ],
};

const EARTH_RADIUS_MI = 3958.8;
const toRad = (deg) => (deg * Math.PI) / 180;

/** Great-circle distance in miles. */
export function milesBetween(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_MI * Math.asin(Math.sqrt(a));
}

/** "Under 5 mi", "8 mi", "45 mi", "120 mi": rounder the farther it is, since it's straight-line anyway. */
export function formatMiles(miles) {
  if (!Number.isFinite(miles)) return "";
  if (miles < 5) return "under 5 mi";
  const step = miles < 20 ? 1 : miles < 100 ? 5 : 10;
  return `${Math.round(miles / step) * step} mi`;
}

/** The `count` nearest places in a group, each with `miles`. */
export function nearest(group, lat, lng, count = 1, places = PLACES) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];
  return (places[group] ?? [])
    .map((p) => ({ ...p, miles: milesBetween(lat, lng, p.lat, p.lng) }))
    .sort((a, b) => a.miles - b.miles)
    .slice(0, count);
}

/**
 * Everything the city page shows, or null without coordinates. Airports: the nearest
 * one, plus the nearest major hub when the nearest isn't one.
 */
export function gettingAway(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const [airport] = nearest("airports", lat, lng, 1);
  const hub = airport?.hub
    ? null
    : nearest("airports", lat, lng, PLACES.airports.length).find((a) => a.hub) ?? null;
  return {
    nationalParks: nearest("nationalParks", lat, lng, 3),
    themeParks: nearest("themeParks", lat, lng, 2),
    skiAreas: nearest("skiAreas", lat, lng, 2),
    airports: hub ? [airport, hub] : [airport],
  };
}
