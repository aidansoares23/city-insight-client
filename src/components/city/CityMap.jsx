import { lazy, Suspense } from "react";

// Leaflet is about 50 KB gzipped, so it loads after the page instead of holding it up.
const CityMapLeaflet = lazy(() => import("./CityMapLeaflet"));

/** Single-city map (props: see CityMapLeaflet). Returns null if coordinates are missing. */
export default function CityMap(props) {
  if (!Number.isFinite(props.lat) || !Number.isFinite(props.lng)) return null;

  return (
    // Same heights as the map when it first shows, so nothing jumps when it arrives.
    <Suspense fallback={<div className="h-44 animate-pulse bg-sky-wash/70 sm:h-[380px]" />}>
      <CityMapLeaflet {...props} />
    </Suspense>
  );
}
