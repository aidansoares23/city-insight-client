import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/Button.jsx";
import { ArrowRight } from "lucide-react";
import BrandMark from "@/components/layout/BrandMark";
import { usePageTitle } from "@/hooks/usePageTitle";

/** Truncates a pathname to 48 characters with an ellipsis to prevent overflow on mobile. */
function nicePathname(pathname) {
  const raw = typeof pathname === "string" ? pathname : "";
  const safe = raw.trim() || "/";
  return safe.length > 48 ? safe.slice(0, 48) + "…" : safe;
}

// A hand-placed skyline in the CityArt style (logo navy, sky-blue bars, soft hills).
const BUILDINGS = [
  { x: 168, w: 22, h: 46 }, { x: 192, w: 18, h: 70 }, { x: 212, w: 28, h: 58 },
  { x: 242, w: 20, h: 96 }, { x: 264, w: 30, h: 128, tower: true }, { x: 296, w: 24, h: 88 },
  { x: 322, w: 32, h: 104 }, { x: 356, w: 20, h: 72 }, { x: 378, w: 26, h: 54 },
  { x: 406, w: 18, h: 38 },
];
const BARS = [{ x: 300, h: 92 }, { x: 322, h: 120 }, { x: 344, h: 146 }];
const GROUND = 196;

/** A map pin with a question mark wanders over a small skyline, looking for the page. */
function LostPin() {
  return (
    <div className="mx-auto w-full max-w-xl overflow-hidden rounded-3xl">
      <style>{`
        @keyframes nfWander {
          0%, 100% { transform: translateX(0); }
          30%      { transform: translateX(150px); }
          45%      { transform: translateX(150px); }
          75%      { transform: translateX(-140px); }
          88%      { transform: translateX(-140px); }
        }
        @keyframes nfBob {
          0%, 100% { transform: translateY(0) rotate(-4deg); }
          50%      { transform: translateY(-10px) rotate(4deg); }
        }
        @keyframes nfShadow {
          0%, 100% { transform: scale(1);    opacity: 0.22; }
          50%      { transform: scale(0.7);  opacity: 0.12; }
        }
        @keyframes nfDrift {
          from { transform: translateX(-120px); }
          to   { transform: translateX(640px); }
        }
        @keyframes nfRise {
          from { transform: scaleY(0); }
          to   { transform: scaleY(1); }
        }
        .nf-wander { animation: nfWander 12s ease-in-out infinite; }
        .nf-bob    { animation: nfBob 2.4s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 100%; }
        .nf-shadow { animation: nfShadow 2.4s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
        .nf-drift  { animation: nfDrift 40s linear infinite; }
        .nf-rise   { animation: nfRise 1.2s cubic-bezier(.2,.8,.2,1) both; transform-box: fill-box; transform-origin: 50% 100%; }
        @media (prefers-reduced-motion: reduce) {
          .nf-wander, .nf-bob, .nf-shadow, .nf-drift, .nf-rise { animation: none; }
        }
      `}</style>
      <svg viewBox="0 0 600 220" className="block h-auto w-full" aria-hidden="true">
        <defs>
          <linearGradient id="nf-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#eaf4fb" />
            <stop offset="100%" stopColor="#c4e0f1" />
          </linearGradient>
        </defs>

        <rect width="600" height="220" fill="url(#nf-sky)" />
        <circle cx="470" cy="58" r="24" fill="#ffffff" opacity="0.9" />

        <g className="nf-drift" opacity="0.85">
          <ellipse cx="60" cy="44" rx="30" ry="9" fill="#ffffff" />
          <ellipse cx="82" cy="38" rx="20" ry="9" fill="#ffffff" />
        </g>

        <path d="M0 220 L0 160 C80 150 120 140 200 150 C300 162 360 132 450 140 C520 146 560 156 600 150 L600 220 Z" fill="#a9cde3" opacity="0.45" />

        {BARS.map((b, i) => (
          <rect
            key={`bar-${i}`}
            className="nf-rise"
            style={{ animationDelay: `${0.2 + i * 0.15}s` }}
            x={b.x} y={GROUND - b.h} width="16" height={b.h} rx="1.5" fill="#9ec7e0" opacity="0.8"
          />
        ))}

        {BUILDINGS.map((b, i) => (
          <g key={`b-${i}`} fill={b.tower ? "#40576d" : "#223446"} opacity="0.88">
            <rect x={b.x} y={GROUND - b.h} width={b.w} height={b.h} rx="0.5" />
            {b.tower && <rect x={b.x + b.w / 2 - 1.5} y={GROUND - b.h - 16} width="3" height="16" />}
          </g>
        ))}

        <path d="M0 220 L0 198 C120 192 220 200 320 196 C420 192 520 200 600 194 L600 220 Z" fill="#a9cde3" />

        {/* The lost pin and its shadow move together. */}
        <g className="nf-wander">
          <ellipse className="nf-shadow" cx="300" cy="206" rx="12" ry="3" fill="#223446" />
          <g className="nf-bob">
            <path
              d="M300 196 C296 186 284 176 284 164 A16 16 0 1 1 316 164 C316 176 304 186 300 196 Z"
              fill="#2f7fb0"
            />
            <text x="300" y="170" textAnchor="middle" fontSize="17" fontWeight="700" fill="#ffffff">?</text>
          </g>
        </g>
      </svg>
    </div>
  );
}

/** 404 page: the attempted path, a little skyline, and ways back. Renders outside the main layout. */
export default function NotFound() {
  const location = useLocation();
  const path = nicePathname(location?.pathname);
  usePageTitle("Page not found", { noindex: true });

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="mx-auto w-full max-w-5xl px-6 py-5">
        <BrandMark />
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 pb-20 text-center animate-in fade-in duration-300">
        <LostPin />

        <p className="eyebrow mt-10">404</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
          We couldn’t find that page
        </h1>
        <p className="mx-auto mt-4 max-w-lg leading-relaxed text-slate-600">
          Nothing lives at <span className="break-all font-mono text-sm text-ink">{path}</span>. It may have
          moved, or the link may have a typo.
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild variant="primary" size="lg" className="group">
            <Link to="/cities">
              Explore cities
              <ArrowRight className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="lg">
            <Link to="/">Home</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
