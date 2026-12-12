import "leaflet/dist/leaflet.css";
import "@/lib/leafletIcon";
import L from "leaflet";
import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { placeSearchUrl } from "@/lib/maps";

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

/** Frames the map around the pins whenever the set of places changes. */
function FitToPlaces({ places }) {
  const map = useMap();
  const key = places.map((p) => p.id).join(",");
  useEffect(() => {
    if (places.length) map.fitBounds(places.map((p) => [p.lat, p.lng]), { padding: [40, 40], maxZoom: 14 });
    // The ids say when the set changed; the array itself is new every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key]);
  return null;
}

/**
 * Single-city Leaflet map. Returns null if coordinates are missing.
 * With `places` (from `numberedPlaces`) it shows a numbered pin for each instead of the
 * city marker; `activeId` highlights one, and `onSelect(id)` fires when a pin is clicked.
 */
export default function CityMap({ cityName, state, lat, lng, zoom = 11, places = [], activeId = null, onSelect }) {
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
  if (!hasCoords) return null;

  return (
    <div className="overflow-hidden bg-white">
      <div className="relative z-0 h-[320px] w-full sm:h-[380px]">
        <MapContainer
          className="z-0"
          center={[lat, lng]}
          zoom={zoom}
          scrollWheelZoom={false}
          style={{ height: "100%", width: "100%" }}
        >
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />

          {places.length ? (
            <>
              <FitToPlaces places={places} />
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
      </div>
    </div>
  );
}
