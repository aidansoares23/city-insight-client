import { useEffect, useState } from "react";
import api from "@/services/api";
import { FALLBACK_NORMS, scoreCity, toCalculatorNorms } from "@/lib/livabilityNorms";
import { Star, Shield, DollarSign, Wind, Info, Users, Wallet, Sun } from "lucide-react";
import { scoreColor, scoreLabel } from "@/lib/ratings";
import { toOutOf10, clamp01 } from "@/lib/format";
import { cn } from "@/utils/utils";

// A typical city: the median of each public signal (2026-12-08), with a few good reviews.
const DEFAULTS = { review: 7, reviews: 3, safety: 7.6, rent: 2100, income: 97000, aqi: 32, comfy: 264 };

/** The live ranges, starting from the fallback until they load. */
function useLivabilityNorms() {
  const [norms, setNorms] = useState(FALLBACK_NORMS);
  useEffect(() => {
    let active = true;
    api
      .get("/livability/norms")
      .then(({ data }) => active && data?.norms && setNorms(toCalculatorNorms(data.norms)))
      .catch(() => {}); // the fallback is close enough for a demo
    return () => {
      active = false;
    };
  }, []);
  return norms;
}


function ScoreRing({ score100 }) {
  const r = 72;
  const circumference = 2 * Math.PI * r;
  const score10 = toOutOf10(score100);
  const pct = score100 == null ? 0 : clamp01(score100 / 100);
  const tone = scoreColor(score10);
  const label = scoreLabel(score10);

  return (
    <div className="relative mx-auto flex h-48 w-48 items-center justify-center">
      <svg
        viewBox="0 0 200 200"
        className="absolute inset-0 h-full w-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="100" cy="100" r={r}
          fill="none"
          stroke="hsl(var(--muted))"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <circle
          cx="100" cy="100" r={r}
          fill="none"
          stroke="hsl(var(--ink))"
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={`${circumference * pct} ${circumference * (1 - pct)}`}
          style={{ transition: "stroke-dasharray 0.35s ease" }}
        />
      </svg>
      <div className="relative z-10 flex flex-col items-center gap-0.5 text-center">
        {score100 != null ? (
          <>
            <span className="text-5xl font-semibold leading-none tabular-nums text-ink">
              {Math.round(score100)}
            </span>
            <span className="text-sm font-medium text-slate-500">/100</span>
            {label && (
              <span className={cn("mt-2 text-xs font-semibold", tone.text)}>
                {label}
              </span>
            )}
          </>
        ) : (
          <span className="text-lg font-semibold text-slate-500">N/A</span>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// FactorBar — visual output row
// ---------------------------------------------------------------------------

const pctOf = (share) => Math.round(share * 100);

function FactorBar({ icon: Icon, name, weight, normalizedScore, rawLabel }) {
  const score10 = normalizedScore == null ? null : normalizedScore / 10;
  const tone = scoreColor(score10);
  const label = scoreLabel(score10);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Icon className="h-4 w-4 shrink-0 text-sky-deep" />
          <span className="truncate text-sm font-medium text-ink">{name}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {label && <span className={cn("text-xs font-medium", tone.text)}>{label}</span>}
          <span className="text-xs tabular-nums text-slate-500">· {weight}%</span>
        </div>
      </div>

      <div className="flex items-center gap-3 pl-6">
        <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-[hsl(var(--muted))]">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-sky-deep/85"
            style={{ width: `${normalizedScore ?? 0}%`, transition: "width 0.35s ease" }}
          />
        </div>
        <span className="w-20 text-right text-xs font-medium tabular-nums text-slate-600">
          {rawLabel}
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// SliderInput — labeled range slider
// ---------------------------------------------------------------------------

function SliderInput({ icon: Icon, label, description, value, min, max, step, onChange, formatValue }) {
  const pct = ((value - min) / (max - min)) * 100;

  return (
    <div className="space-y-1.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Icon className="mt-0.5 h-4 w-4 shrink-0 self-start text-sky-deep" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink">{label}</p>
            <p className="text-xs text-slate-500">{description}</p>
          </div>
        </div>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-ink">
          {formatValue(value)}
        </span>
      </div>

      <div className="pl-6">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={label}
          aria-valuetext={formatValue(value)}
          onChange={(e) => onChange(Number(e.target.value))}
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full accent-[hsl(var(--ink))] outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-ink [&::-webkit-slider-thumb]:shadow [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-ink"
          style={{
            background: `linear-gradient(to right, hsl(var(--sky-deep)) ${pct}%, hsl(var(--border)) ${pct}%)`,
          }}
        />
        <div className="mt-1 flex justify-between text-[10px] text-slate-500">
          <span>{formatValue(min)}</span>
          <span>{formatValue(max)}</span>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// LivabilityBreakdown — interactive score calculator
// ---------------------------------------------------------------------------

export default function LivabilityBreakdown() {
  const norms = useLivabilityNorms();
  const [review,  setReview]  = useState(DEFAULTS.review);
  const [reviews, setReviews] = useState(DEFAULTS.reviews);
  const [safety,  setSafety]  = useState(DEFAULTS.safety);
  const [rent,    setRent]    = useState(DEFAULTS.rent);
  const [income,  setIncome]  = useState(DEFAULTS.income);
  const [aqi,     setAqi]     = useState(DEFAULTS.aqi);
  const [comfy,   setComfy]   = useState(DEFAULTS.comfy);

  const { reviewScore, safetyScore, rentScore, aqiScore, climateScore, livability, shares, rentShare } = scoreCity(
    { review, reviews, safety, rent, income, aqi, comfy },
    norms,
  );

  return (
    <div className="rounded-3xl border border-line bg-white p-5 sm:p-8">
      <div className="grid gap-8 lg:grid-cols-2 lg:items-start">
        {/* Left: sliders */}
        <div className="space-y-6">
          <SliderInput
            icon={Star}
            label="Community Rating"
            description="Average resident review score"
            value={review} min={1} max={10} step={0.1}
            onChange={setReview}
            formatValue={(v) => `${v.toFixed(1)} / 10`}
          />
          <SliderInput
            icon={Users}
            label="Number of Reviews"
            description="Reviews earn weight as they come in: half of their 39% at 5 reviews"
            value={reviews} min={0} max={200} step={1}
            onChange={setReviews}
            formatValue={(v) => `${v}`}
          />
          <SliderInput
            icon={Shield}
            label="Safety Score"
            description="Crime-based safety index (higher = safer)"
            value={safety} min={1} max={10} step={0.1}
            onChange={setSafety}
            formatValue={(v) => `${v.toFixed(1)} / 10`}
          />
          <SliderInput
            icon={DollarSign}
            label="Monthly Rent"
            description="Median rent in this city"
            value={rent} min={500} max={5000} step={50}
            onChange={setRent}
            formatValue={(v) => `$${v.toLocaleString()}`}
          />
          <SliderInput
            icon={Wallet}
            label="Median Family Income"
            description="What locals earn, for rent as a share of income"
            value={income} min={40000} max={200000} step={1000}
            onChange={setIncome}
            formatValue={(v) => `$${Math.round(v / 1000)}K`}
          />
          <SliderInput
            icon={Wind}
            label="Air Quality (AQI)"
            description="Lower AQI = cleaner air"
            value={aqi} min={0} max={300} step={1}
            onChange={setAqi}
            formatValue={(v) => `AQI ${v}`}
          />
          <SliderInput
            icon={Sun}
            label="Comfortable Days"
            description="Days a year with a high of 60–89°F and no real rain"
            value={comfy} min={100} max={365} step={1}
            onChange={setComfy}
            formatValue={(v) => `${v} days`}
          />
        </div>

        {/* Right: score ring + factor bars */}
        <div className="flex flex-col gap-6">
          <ScoreRing score100={livability} />

          <div className="space-y-4">
            <FactorBar
              icon={Star} name="Community Rating" weight={pctOf(shares.review)}
              normalizedScore={reviews > 0 ? reviewScore : null}
              rawLabel={reviews > 0 ? `${review.toFixed(1)} / 10 · ${reviews} ${reviews === 1 ? "review" : "reviews"}` : "No reviews yet"}
            />
            <FactorBar
              icon={Shield} name="Safety" weight={pctOf(shares.safety)}
              normalizedScore={safetyScore}
              rawLabel={`${safety.toFixed(1)} / 10`}
            />
            <FactorBar
              icon={DollarSign} name="Affordability" weight={pctOf(shares.rent)}
              normalizedScore={rentScore}
              rawLabel={`$${rent.toLocaleString()} · ${Math.round(rentShare * 100)}% of income`}
            />
            <FactorBar
              icon={Wind} name="Air Quality" weight={pctOf(shares.aqi)}
              normalizedScore={aqiScore}
              rawLabel={`AQI ${aqi}`}
            />
            <FactorBar
              icon={Sun} name="Climate" weight={pctOf(shares.climate)}
              normalizedScore={climateScore}
              rawLabel={`${comfy} days`}
            />
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-start gap-2 border-t border-line/70 pt-4 text-xs leading-relaxed text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
        <span>
          Safety, rent, air quality and comfortable days are each scored on a fixed scale set from the spread
          across California cities, so a city’s score changes only when its own data does: safety 0 to 9,
          rent $1,300 (best) to $3,400 a month, rent at 12% to 32% of family income, air from AQI 20 to 65,
          and 140 to 340 comfortable days a year. The resident rating is scored on its own 1–10 scale,
          and reviews earn their weight as they come in: up to 39% of the score, half of that at 5 reviews,
          with public data carrying the rest. Affordability is half the rent itself and half rent as a share
          of local family income. A city with no air reading counts as average for air.
        </span>
      </div>
    </div>
  );
}
