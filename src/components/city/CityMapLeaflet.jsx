import "leaflet/dist/leaflet.css";
import "@/lib/leafletIcon";
import L from "leaflet";
import { useEffect, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { placeSearchUrl } from "@/lib/maps";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/utils/utils";

/** A round numbered pin; the active one is larger and blue, to match its card. */
function pinIcon(number, active) {
  const size = active ? 34 : 28;
  return L.divIcon({
    className: "",
    html: `<span class="flex h-full w-full items-center justify-center rounded-full border-2 border-white text-xs font-semibold text-white shadow-md ${
      active ? "bg-sky-deep" : "bg-ink"
    }">${number}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

// Space kept clear around the pins, [x, y] px. On phones the top holds the expand button.
const PIN_MARGIN = { padding: [40, 40] };
const PIN_MARGIN_PHONE = { paddingTopLeft: [40, 68], paddingBottomRight: [40, 34] };

/** Frames the map around the pins whenever the set of places (or the map's size) changes. */
function FitToPlaces({ places, sizeKey, margin }) {
  const map = useMap();
  const key = places.map((p) => p.id).join(",");
  useEffect(() => {
    if (!places.length) return undefined;
    const fit = () => map.fitBounds(places.map((p) => [p.lat, p.lng]), { ...margin, maxZoom: 14 });
    fit();
    // The new height can land after this runs (it does with Reduce Motion on), so fit again then.
    map.once("resize", fit);
    return () => map.off("resize", fit);
    // The ids say when the set changed; the array itself is new every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key, sizeKey, margin]);
  return null;
}

/**
 * A small phone map is a picture: one finger scrolls the page, not the map. Expanded,
 * it drags and pinches like a normal map. Also tells Leaflet the box changed size.
 */
function SyncInteraction({ locked }) {
  const map = useMap();
  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  useEffect(() => {
    map.invalidateSize();
    for (const handler of [map.dragging, map.touchZoom, map.doubleClickZoom, map.boxZoom, map.keyboard]) {
      if (locked) handler?.disable();
      else handler?.enable();
    }
    // The +/- buttons would only expand it, so they wait until it's open.
    if (locked) map.zoomControl?.remove();
    else map.zoomControl?.addTo(map);
  }, [map, locked]);
  return null;
}

const OVERLAY_BUTTON =
  // Top corner: the bottom right holds the OpenStreetMap credit, which must stay readable.
  "absolute right-3 top-3 z-[500] inline-flex items-center gap-1.5 rounded-full border border-line bg-white/95 px-3.5 py-2 text-sm font-medium text-ink shadow-sm";

/**
 * Single-city Leaflet map. Needs finite coordinates; CityMap.jsx checks that and loads this file.
 * With `places` (from `numberedPlaces`) it shows a numbered pin for each instead of the
 * city marker; `activeId` highlights one, and `onSelect(id)` fires when a pin is clicked.
 *
 * On phones it starts as a short strip that doesn't catch page scrolling; tapping it
 * (or "Expand map") makes it tall and draggable, and "Shrink map" folds it back.
 */
export default function CityMapLeaflet({ cityName, state, lat, lng, zoom = 11, places = [], activeId = null, onSelect }) {
  const isPhone = useMediaQuery("(max-width: 639px)");
  const [expanded, setExpanded] = useState(false);
  const compact = isPhone && !expanded;

  return (
    <div className="overflow-hidden bg-white">
      <div
        className={cn(
          "relative z-0 w-full sm:h-[380px]",
          compact ? "h-44" : isPhone ? "h-[70svh]" : "h-[320px]",
        )}
      >
        <MapContainer
          className="z-0"
          center={[lat, lng]}
          zoom={zoom}
          scrollWheelZoom={false}
          style={{ height: "100%", width: "100%" }}
        >
          <SyncInteraction locked={compact} />
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />

          {places.length ? (
            <>
              <FitToPlaces places={places} sizeKey={compact ? "compact" : "full"} margin={isPhone ? PIN_MARGIN_PHONE : PIN_MARGIN} />
              {places.map((place) => (
                <Marker
                  key={place.id}
                  position={[place.lat, place.lng]}
                  icon={pinIcon(place.number, place.id === activeId)}
                  zIndexOffset={place.id === activeId ? 1000 : 0}
                  alt={place.name}
                  eventHandlers={{ click: () => onSelect?.(place.id) }}
                >
                  <Popup>
                    <div className="text-sm">
                      <div className="font-semibold">{place.name}</div>
                      {place.category ? <div className="text-slate-500">{place.category}</div> : null}
                      <a href={placeSearchUrl(place.name, cityName)} target="_blank" rel="noopener noreferrer">
                        Open in Google Maps
                      </a>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </>
          ) : (
            <Marker position={[lat, lng]} alt={cityName}>
              <Popup>
                <div className="text-sm">
                  <div className="font-semibold">{cityName}</div>
                  {state ? <div className="text-muted-foreground">{state}</div> : null}
                </div>
              </Popup>
            </Marker>
          )}
        </MapContainer>

        {compact ? (
          // The whole strip is the button, so any tap opens it.
          <button type="button" onClick={() => setExpanded(true)} className="absolute inset-0 z-[500] cursor-pointer" aria-label={`Expand the map of ${cityName}`}>
            <span className={OVERLAY_BUTTON}>
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
              Expand map
            </span>
          </button>
        ) : isPhone ? (
          <button type="button" onClick={() => setExpanded(false)} className={OVERLAY_BUTTON}>
            <Minimize2 className="h-4 w-4" aria-hidden="true" />
            Shrink map
          </button>
        ) : null}
      </div>
    </div>
  );
}
