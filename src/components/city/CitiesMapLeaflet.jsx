import "leaflet/dist/leaflet.css";
import "@/lib/leafletIcon";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { Link } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { fmtMoney, fmtNum, toOutOf10 } from "@/lib/format";
import { scoreColor, scoreLabel } from "@/lib/ratings";

/** Intercepts wheel events: Ctrl/Cmd+scroll zooms the map; plain scroll shows a hint. */
function CtrlScrollZoom({ onHint }) {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();

    const onWheel = (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        e.stopPropagation();
        const delta = e.deltaY < 0 ? 1 : -1;
        map.setZoom(map.getZoom() + delta);
      } else {
        onHint();
      }
    };

    container.addEventListener("wheel", onWheel, { passive: false });
    return () => container.removeEventListener("wheel", onWheel);
  }, [map, onHint]);

  return null;
}

/** Frames the map around the cities shown, so picking a region zooms to it. */
function FitToCities({ cities }) {
  const map = useMap();
  const key = cities.map((c) => c.slug).join(",");
  useEffect(() => {
    const points = cities.map((c) => [Number(c.lat), Number(c.lng)]);
    if (points.length) map.fitBounds(points, { padding: [40, 40], maxZoom: 11 });
    // The slugs say when the set changed; the array itself is new every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key]);
  return null;
}

function CityPopup({ city }) {
  // Livability is out of 100 everywhere it's shown; the label scale wants /10.
  const raw = city?.livabilityScore;
  const hasScore = raw != null && Number.isFinite(Number(raw));
  const score = hasScore ? Math.round(Number(raw)) : null;
  const outOf10 = hasScore ? toOutOf10(raw) : null;
  const tone = scoreColor(outOf10);
  const label = scoreLabel(outOf10);
  return (
    <div className="min-w-[180px]">
      {/* Header */}
      <div className="mb-1.5 flex items-start justify-between gap-2">
        <div>
          <div className="text-sm font-bold leading-tight text-slate-900">{city.name}</div>
          {city.state && <div className="mt-px text-[11px] text-slate-500">{city.state}</div>}
        </div>
        {label && (
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${tone.pill}`}>
            {label}
          </span>
        )}
      </div>

      {/* Score */}
      <div className="mb-0.5 flex items-baseline gap-0.5">
        <span className="text-[26px] font-extrabold leading-none text-slate-900">
          {score ?? "N/A"}
        </span>
        <span className="text-[11px] text-slate-500">/100</span>
      </div>
      <div className="mb-2 text-[11px] text-slate-500">Overall livability</div>

      {/* Stats row */}
      <div className="mb-2.5 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-slate-100 pt-2">
        <div>
          <div className="text-[10px] text-slate-500">Safety</div>
          <div className="text-xs font-semibold text-slate-900">
            {city?.safetyScore != null ? `${fmtNum(city.safetyScore, { digits: 1 })}/10` : "N/A"}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500">Median rent</div>
          <div className="text-xs font-semibold text-slate-900">{fmtMoney(city?.medianRent)}</div>
        </div>
        {city?.reviewCount != null && (
          <div>
            <div className="text-[10px] text-slate-500">Reviews</div>
            <div className="text-xs font-semibold text-slate-900">{city.reviewCount}</div>
          </div>
        )}
      </div>

      <Link
        to={`/cities/${city.slug}`}
        className="text-xs font-semibold text-sky-deep hover:underline"
      >
        View details →
      </Link>
    </div>
  );
}

/** Leaflet map rendering filtered cities as markers with enriched popups. */
export default function CitiesMapLeaflet({ cities = [] }) {
  const mapped = cities.filter(
    (city) => Number.isFinite(Number(city.lat)) && Number.isFinite(Number(city.lng)),
  );

  const [showHint, setShowHint] = useState(false);
  const hintTimer = useRef(null);

  const triggerHint = () => {
    setShowHint(true);
    clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setShowHint(false), 1800);
  };

  if (mapped.length === 0) {
    return (
      <div className="py-6 text-center text-sm text-slate-500">
        No cities have coordinates yet.
      </div>
    );
  }

  const center = [Number(mapped[0].lat), Number(mapped[0].lng)];

  return (
    <div className="relative z-0 h-[500px] w-full overflow-hidden rounded-xl">
      <MapContainer
        className="z-0"
        center={center}
        zoom={5}
        scrollWheelZoom={false}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <CtrlScrollZoom onHint={triggerHint} />
        <FitToCities cities={mapped} />

        {mapped.map((city) => (
          <Marker key={city.slug} position={[Number(city.lat), Number(city.lng)]} alt={city.name}>
            <Popup>
              <CityPopup city={city} />
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {showHint && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="rounded-lg bg-black/60 px-4 py-2 text-sm font-medium text-white backdrop-blur-sm">
            Hold <kbd className="rounded bg-white/20 px-1 font-mono">Ctrl</kbd> and scroll to zoom
          </div>
        </div>
      )}
    </div>
  );
}
