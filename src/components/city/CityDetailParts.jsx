// Pieces of the city page (pages/CityDetail.jsx).
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, ExternalLink } from "lucide-react";
import { cn } from "@/utils/utils";
import { toOutOf10, clamp01, safeNumOrNull } from "@/lib/format";
import { scoreColor, scoreLabel } from "@/lib/ratings";
import { placeSearchUrl } from "@/lib/maps";
import PrioritiesButton from "@/components/account/PrioritiesButton";
import { formatMiles } from "@/lib/nearby";

/** The ruled row "the numbers" sit in: two across on phones, one row of equal columns on wide screens. */
export function FactGrid({ children }) {
  return (
    <dl className="grid grid-cols-2 divide-line border-y border-line lg:auto-cols-fr lg:grid-flow-col lg:divide-x">
      {children}
    </dl>
  );
}

/** One figure in the "numbers" row: label, value, a short note. */
export function Figure({ label, value, note }) {
  return (
    <div className="min-w-0 py-5 sm:px-6 sm:first:pl-0">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="mt-1.5 truncate text-2xl font-semibold tabular-nums text-ink">
        {value}
      </dd>
      {note ? <dd className="mt-1 text-xs text-slate-500">{note}</dd> : null}
    </div>
  );
}

/**
 * One quiet link that opens more detail in place (charts, breakdowns), so the page
 * leads with the short version. `show` and `hide` are the link's two labels.
 */
export function Disclosure({ show, hide, className, children }) {
  return (
    <details className={cn("group", className)}>
      <summary className="inline-flex h-10 cursor-pointer list-none items-center gap-1.5 rounded-full border border-line bg-white px-5 text-sm font-medium text-ink transition-colors hover:border-slate-300 hover:bg-canvas [&::-webkit-details-marker]:hidden">
        <span className="group-open:hidden">{show}</span>
        <span className="hidden group-open:inline">{hide}</span>
      </summary>
      <div className="mt-6">{children}</div>
    </details>
  );
}

/** Locals' rating next to the objective data for one category. */
export function RatingRow({ label, value, objective, polarity = "higher_is_better" }) {
  const safeValue = safeNumOrNull(value);
  const safeObjective = safeNumOrNull(objective);
  const fillPercent = safeValue == null ? 0 : clamp01(safeValue / 10) * 100;
  const objectiveFillPercent =
    safeObjective == null ? 0 : clamp01(safeObjective / 10) * 100;

  const canCompare = safeValue != null && safeObjective != null;
  const gap = canCompare ? safeValue - safeObjective : null;
  const isClose = gap != null && Math.abs(gap) < 0.4;

  let gapMsg = null;
  if (canCompare && !isClose) {
    const localsHigher = polarity === "higher_is_better" ? gap > 0 : gap < 0;
    gapMsg = localsHigher
      ? "Locals rate it higher than the data"
      : "Locals rate it lower than the data";
  }

  return (
    <div className="grid grid-cols-[7rem_1fr] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[9rem_1fr]">
      <span className="text-sm font-medium text-ink">{label}</span>
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-sky-deep transition-[width] duration-500"
            style={{
              width: `${fillPercent}%`,
              opacity: safeValue == null ? 0.25 : 0.85,
            }}
          />
        </div>
        <span className="w-9 text-right text-sm font-semibold tabular-nums text-ink">
          {safeValue == null ? "–" : safeValue.toFixed(1)}
        </span>
      </div>
      {safeObjective != null && (
        <>
          <span />
          <div className="flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-slate-300 transition-[width] duration-500"
                style={{ width: `${objectiveFillPercent}%` }}
              />
            </div>
            <span className="w-9 text-right text-xs tabular-nums text-slate-500">
              {safeObjective.toFixed(1)}
            </span>
          </div>
        </>
      )}
      {gapMsg && (
        <>
          <span />
          <span className="text-xs text-slate-500">{gapMsg}</span>
        </>
      )}
    </div>
  );
}

const GETAWAY_GROUPS = [
  { key: "nationalParks", label: "National parks" },
  { key: "themeParks", label: "Theme parks" },
  { key: "skiAreas", label: "Skiing" },
  { key: "airports", label: "Airports" },
];

/** Airports read "San Luis Obispo (SBP)"; other places use their short label if they have one. */
const placeName = (p, group) => (group === "airports" ? `${p.name} (${p.short})` : p.short ?? p.name);

/**
 * "Getting away": the nearest of each kind of place, from `gettingAway()` in lib/nearby.
 * The heading and the straight-line note come from the page. The nearest one leads;
 * the next ones sit underneath, smaller. `coast` ({ headline, miles }) adds the ocean first.
 */
export function GettingAway({ places, coast = null }) {
  if (!places) return null;
  return (
    <div>
      <dl className="grid grid-cols-2 divide-line border-y border-line lg:auto-cols-fr lg:grid-flow-col lg:divide-x">
        {coast ? (
          <div className="min-w-0 py-5 pr-4 lg:px-6 lg:first:pl-0">
            <dt className="text-sm text-slate-500">The coast</dt>
            <dd className="mt-1.5 text-lg font-semibold leading-snug text-ink">{coast.headline}</dd>
            <dd className="text-sm tabular-nums text-slate-600">{formatMiles(coast.miles)}</dd>
          </div>
        ) : null}
        {GETAWAY_GROUPS.map(({ key, label }) => {
          const [first, ...rest] = places[key] ?? [];
          if (!first) return null;
          return (
            <div key={key} className="min-w-0 py-5 pr-4 lg:px-6 lg:first:pl-0">
              <dt className="text-sm text-slate-500">{label}</dt>
              <dd className="mt-1.5 text-lg font-semibold leading-snug text-ink">{placeName(first, key)}</dd>
              <dd className="text-sm tabular-nums text-slate-600">{formatMiles(first.miles)}</dd>
              {rest.length ? (
                <dd className="mt-2 space-y-0.5 text-sm text-slate-500">
                  {rest.map((p) => (
                    <p key={p.name} className="lg:truncate">
                      {placeName(p, key)} <span className="tabular-nums">· {formatMiles(p.miles)}</span>
                    </p>
                  ))}
                </dd>
              ) : null}
            </div>
          );
        })}
      </dl>
    </div>
  );
}

/**
 * One place in "Things to do", linking to a Google Maps search. With `number` it shows
 * the matching map pin's number; `active` highlights it while its pin is.
 */
export function AttractionCard({ place, cityName, number, active = false, onActivate, onDeactivate }) {
  const primaryCategory = place.categories?.[0] ?? null;

  return (
    <a
      href={placeSearchUrl(place.name, cityName)}
      target="_blank"
      rel="noopener noreferrer"
      onMouseEnter={onActivate}
      onMouseLeave={onDeactivate}
      onFocus={onActivate}
      onBlur={onDeactivate}
      className={cn(
        "group flex items-start justify-between gap-3 rounded-2xl border bg-white p-4 transition-colors hover:bg-canvas",
        active ? "border-sky-deep" : "border-line hover:border-slate-300",
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        {number != null ? (
          <span
            aria-hidden="true"
            className={cn(
              "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white transition-colors",
              active ? "bg-sky-deep" : "bg-ink",
            )}
          >
            {number}
          </span>
        ) : null}
        <div className="min-w-0">
          <p className="truncate text-[15px] font-medium text-ink">
            {place.name}
          </p>
          <p className="mt-0.5 truncate text-xs text-slate-500">
            {[
              primaryCategory,
              place.rating != null ? `${place.rating.toFixed(1)}/10` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {place.address ? (
            <p className="mt-1 line-clamp-1 text-xs text-slate-500">
              {place.address}
            </p>
          ) : null}
        </div>
      </div>
      <ExternalLink
        className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-500 transition-colors group-hover:text-ink"
        aria-label={`Open ${place.name} in Google Maps`}
      />
    </a>
  );
}

/** The one place the livability score lives: number, word, and how it's made. */
/** A full-width row link at the foot of the livability card. */
const PANEL_LINK =
  "flex min-h-11 items-center justify-between gap-3 text-sm font-medium text-ink transition-colors hover:text-sky-deep";

/**
 * The livability score; with personal priorities (`fit` set), the person's fit leads
 * and the site's balanced score sits underneath.
 */
export function LivabilityPanel({ score, reviewCount, fit = null }) {
  const personal = fit != null;
  const shown = personal ? fit : score;
  const out10 = toOutOf10(shown);
  const display = shown != null ? Math.round(Number(shown)) : null;
  const label = scoreLabel(out10);
  const tone = scoreColor(out10);

  return (
    <div className="self-start rounded-3xl bg-canvas p-6">
      <p className="text-sm text-slate-500">{personal ? "Your fit" : "Livability"}</p>
      {display != null ? (
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="text-5xl font-semibold tabular-nums text-ink">
            {display}
          </span>
          <span className="text-base text-slate-500">/100</span>
          {label && (
            <span
              className={`ml-2 rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone.pill}`}
            >
              {label}
            </span>
          )}
        </div>
      ) : (
        <p className="mt-3 text-lg text-slate-500">Not scored yet</p>
      )}
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white">
        <div
          className="h-full rounded-full bg-ink/80"
          style={{
            width: `${display != null ? clamp01(display / 100) * 100 : 0}%`,
          }}
        />
      </div>
      {personal ? (
        <p className="mt-4 text-sm text-slate-500">
          Livability with your priorities. Balanced score:{" "}
          <span className="tabular-nums text-ink">{score != null ? Math.round(Number(score)) : "N/A"}</span>.{" "}
          <PrioritiesButton className="font-medium text-ink underline decoration-sky-soft decoration-2 underline-offset-4 hover:decoration-ink" />
        </p>
      ) : null}
      <p className="mt-4 text-sm leading-relaxed text-slate-500">
        A blend of safety, rent, weather, air quality and{" "}
        {reviewCount > 0
          ? `${reviewCount} resident ${reviewCount === 1 ? "review" : "reviews"}`
          : "resident reviews"}
        .
      </p>
      <div className="-mb-3 mt-4 divide-y divide-line border-t border-line">
        <Link to="/methodology#scores" target="_blank" rel="noopener noreferrer" className={PANEL_LINK}>
          How it’s scored
          <ArrowUpRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
        </Link>
        {personal ? null : (
          <Link to="/quiz" className={PANEL_LINK}>
            Weigh what matters to you
            <ArrowRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  );
}
