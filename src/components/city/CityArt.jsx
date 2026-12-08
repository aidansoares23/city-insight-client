import { useMemo } from "react";
import { cn } from "@/utils/utils";

/** Small deterministic PRNG so each city always gets the same artwork. */
function seededRandom(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Skies built around the logo blues, plus a couple of soft California light tones.
const SKIES = [
  { top: "#eaf4fb", bottom: "#c4e0f1", hills: "#a9cde3", sun: "#ffffff" }, // clear morning
  { top: "#e4eef6", bottom: "#b4d3e8", hills: "#94bcd6", sun: "#f4f9fc" }, // bay blue
  { top: "#f6efe6", bottom: "#e9d9c6", hills: "#cfd9df", sun: "#fff8ef" }, // golden hour
  { top: "#eef3f1", bottom: "#d3e3df", hills: "#b3ccc8", sun: "#ffffff" }, // coastal haze
  { top: "#edf1f8", bottom: "#cfd8ec", hills: "#b0bfdc", sun: "#f8f9fd" }, // dusk
];

/** A soft ridge line across the art, as an SVG path. */
function ridgePath(rand, baseY, amplitude) {
  const points = [];
  const steps = 6;
  for (let i = 0; i <= steps; i++) {
    points.push([(400 / steps) * i, baseY - rand() * amplitude]);
  }
  let d = `M0 260 L0 ${points[0][1]}`;
  for (let i = 1; i < points.length; i++) {
    const [px, py] = points[i - 1];
    const [x, y] = points[i];
    const cx = (px + x) / 2;
    d += ` C${cx} ${py} ${cx} ${y} ${x} ${y}`;
  }
  return `${d} L400 260 Z`;
}

/**
 * Stand-in artwork for cities without a photo: a small skyline in the logo's
 * navy, the rising sky-blue bars behind it, hills and a sun. Same city, same picture.
 */
export default function CityArt({ slug = "", className }) {
  const art = useMemo(() => {
    const rand = seededRandom(slug || "city");
    const sky = SKIES[Math.floor(rand() * SKIES.length)];

    const sun = { cx: 60 + rand() * 280, cy: 50 + rand() * 50, r: 18 + rand() * 14 };
    const farHills = ridgePath(rand, 200, 50);
    const nearHills = ridgePath(rand, 254, 14);

    // Skyline cluster: centred somewhere, width varies, so tiles don't repeat.
    const clusterWidth = 150 + rand() * 150;
    const clusterStart = rand() * (400 - clusterWidth);
    const buildings = [];
    let x = clusterStart;
    const towerIndex = Math.floor(rand() * 5) + 1;
    let i = 0;
    while (x < clusterStart + clusterWidth) {
      const w = 12 + rand() * 22;
      const edge = Math.min(x - clusterStart, clusterStart + clusterWidth - x) / clusterWidth;
      const isTower = i === towerIndex;
      const h = isTower ? 80 + rand() * 30 : 18 + edge * 90 * (0.5 + rand() * 0.6);
      buildings.push({ x, w, h, isTower });
      x += w + 1 + rand() * 3;
      i++;
    }

    // Rising bars (the logo's chart motif), just behind the skyline.
    const barStart = clusterStart + clusterWidth * (0.35 + rand() * 0.3);
    const bars = Array.from({ length: 3 }, (_, j) => ({
      x: barStart + j * 22,
      h: 60 + j * 26 + rand() * 10,
    }));

    return { sky, sun, farHills, nearHills, buildings, bars };
  }, [slug]);

  const gradId = `sky-${slug || "city"}`;

  return (
    <svg
      viewBox="0 0 400 260"
      preserveAspectRatio="xMidYMax slice"
      className={cn("h-full w-full", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={art.sky.top} />
          <stop offset="100%" stopColor={art.sky.bottom} />
        </linearGradient>
      </defs>
      <rect width="400" height="260" fill={`url(#${gradId})`} />
      <circle cx={art.sun.cx} cy={art.sun.cy} r={art.sun.r} fill={art.sky.sun} opacity="0.9" />
      <path d={art.farHills} fill={art.sky.hills} opacity="0.45" />

      {art.bars.map((b, i) => (
        <rect key={`bar-${i}`} x={b.x} y={244 - b.h} width="16" height={b.h} rx="1.5" fill="#9ec7e0" opacity="0.8" />
      ))}

      {art.buildings.map((b, i) => (
        <g key={`b-${i}`} fill={b.isTower ? "#40576d" : "#223446"} opacity="0.88">
          <rect x={b.x} y={244 - b.h} width={b.w} height={b.h} rx="0.5" />
          {b.isTower && <rect x={b.x + b.w / 2 - 1.5} y={244 - b.h - 14} width="3" height="14" />}
        </g>
      ))}

      <path d={art.nearHills} fill={art.sky.hills} opacity="0.9" />
    </svg>
  );
}
