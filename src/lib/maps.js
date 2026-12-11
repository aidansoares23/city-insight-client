/** Google Maps at these coordinates, for an "Open in Google Maps" link. */
export function mapsUrl(lat, lng) {
  return `https://www.google.com/maps?q=${lat},${lng}`;
}
