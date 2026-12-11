import "leaflet/dist/leaflet.css";
import "@/lib/leafletIcon";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";

/** Single-city Leaflet map. Returns null if coordinates are missing. */
export default function CityMap({ cityName, state, lat, lng, zoom = 11 }) {
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
  if (!hasCoords) return null;

  return (
    <div className="overflow-hidden bg-white">
      <div className="relative z-0 h-[360px] w-full">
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

          <Marker position={[lat, lng]} alt={cityName}>
            <Popup>
              <div className="text-sm">
                <div className="font-semibold">{cityName}</div>
                {state ? <div className="text-muted-foreground">{state}</div> : null}
              </div>
            </Popup>
          </Marker>
        </MapContainer>
      </div>
    </div>
  );
}
