/** Google Maps at these coordinates, for an "Open in Google Maps" link. */
export function mapsUrl(lat, lng) {
  return `https://www.google.com/maps?q=${lat},${lng}`;
}

/** Google Maps search for a place by name, narrowed to its city when given. */
export function placeSearchUrl(name, cityName) {
  const query = [name, cityName].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/**
 * Things-to-do places that can go on the map, numbered by their position in the list
 * (from 1) so a pin and its card share a number. Places without usable coordinates are
 * left out, without renumbering the rest.
 * @returns {{ id: string, number: number, name: string, category: string|null, lat: number, lng: number }[]}
 */
export function numberedPlaces(places) {
  return (places ?? [])
    .map((p, i) => ({
      id: placeId(p),
      number: i + 1,
      name: p?.name,
      category: p?.categories?.[0] ?? null,
      lat: p?.lat,
      lng: p?.lng,
    }))
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
}

/** Stable key for a place: its source id, or its name when it has none. */
export function placeId(place) {
  return place?.fsqId ?? place?.name;
}
