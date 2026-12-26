import { lazy, Suspense } from "react";

// Loaded only when someone switches Explore to the map view: Leaflet is about 50 KB gzipped.
const CitiesMapLeaflet = lazy(() => import("./CitiesMapLeaflet"));

/** Map of the filtered cities (props: see CitiesMapLeaflet). */
export default function CitiesMap(props) {
  return (
    <Suspense fallback={<div className="h-[500px] animate-pulse rounded-xl bg-sky-wash/70" />}>
      <CitiesMapLeaflet {...props} />
    </Suspense>
  );
}
