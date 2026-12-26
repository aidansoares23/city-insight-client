import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { usePageTitle } from "@/hooks/usePageTitle";
import { track } from "@/lib/usageEvents";

import CompareRows from "@/components/charts/CompareRows";
import YearOfWeather from "@/components/charts/YearOfWeather";
import CityImage from "@/components/city/CityImage";
import CostCalculator from "@/components/city/CostCalculator";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";
import { fetchAllCities } from "@/lib/cities";
import { bestIndex, fetchMonthlyClimate, temperatureRange, weatherSentence } from "@/lib/charts";
import { useApiResource } from "@/hooks/useApiResource";
import { CHART_COLORS } from "@/lib/chartColors";
import PageHero from "@/components/layout/PageHero";

import { Search, X, Plus, Check } from "lucide-react";

import { fmtMoney, safeNumOrNull } from "@/lib/format";
import { cn } from "@/utils/utils";
import { matchCities } from "@/lib/browse";
import PageSection from "@/components/layout/PageSection";
import { useCityDetailsList } from "@/hooks/useCityDetailsList";

const PARAM_KEYS = ["a", "b", "c", "d"];
const MAX_CITIES = 4;
const MIN_CITIES = 2;

/** One colour per slot (sky, terracotta, pine, violet); matches --chart-1…4. */
const CITY_COLORS = CHART_COLORS.map((stroke) => ({ stroke }));

/** Pairs offered when nothing is picked yet. */
const SUGGESTED_PAIRS = [
  ["san-francisco-ca", "oakland-ca"],
  ["los-angeles-ca", "san-diego-ca"],
  ["sacramento-ca", "fresno-ca"],
];

/** The measured rows of "Side by side", read from the city list. `better` turns the row so better is on the right. */
const COMPARE_ROWS = [
  { key: "livabilityScore", label: "Livability", ends: ["Lower", "Higher"], better: "high", format: (v) => `${Math.round(v)} / 100` },
  { key: "medianRent", label: "Typical rent", ends: ["Pricier", "Cheaper"], better: "low", format: (v) => `${fmtMoney(v)}/mo` },
  { key: "comfortableDays", label: "Comfortable days", ends: ["Fewer", "More"], better: "high", format: (v) => `${Math.round(v)} a year` },
  // Hotter isn't better or worse for everyone, so this row keeps its natural direction.
  { key: "summerHighF", label: "Summer high", ends: ["Cooler", "Hotter"], better: null, format: (v) => `${Math.round(v)}°F` },
  { key: "safetyScore", label: "Safety", ends: ["Less safe", "Safer"], better: "high", format: (v) => `${v.toFixed(1)} / 10` },
  { key: "aqiValue", label: "Air quality", ends: ["Dirtier", "Cleaner"], better: "low", format: (v) => `AQI ${Math.round(v)}` },
  { key: "oceanMiles", label: "To the ocean", ends: ["Farther", "Closer"], better: "low", format: (v) => `${v < 10 ? v.toFixed(1) : Math.round(v)} mi` },
  { key: "walkIndex", label: "Walkability", ends: ["Less", "More"], better: "high", format: (v) => `${v.toFixed(1)} / 20` },
];

const fmtOutOf10Plain = (v) => {
  const n = safeNumOrNull(v);
  return n == null ? "N/A" : n.toFixed(1);
};
const fmtLivability = (v) => {
  const n = safeNumOrNull(v);
  return n == null ? "N/A" : `${Math.round(n)}`;
};

/** Small coloured dot that ties a city to its line on the chart. */
function Dot({ color, className }) {
  return (
    <span
      className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-full", className)}
      style={{ backgroundColor: color }}
      aria-hidden="true"
    />
  );
}

/** Inline city search typeahead. */
function CitySelector({ allCities, selectedSlug, onSelect, placeholder, autoFocus = false }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);
  const closeTimer = useRef(null);

  // Same matching as the main city search (prefix matches first); with no query, show a few to pick from.
  const filtered = useMemo(
    () => (query.trim() ? matchCities(allCities, query) : allCities.slice(0, 8)),
    [allCities, query],
  );

  const handleSelect = (city) => {
    setQuery("");
    setOpen(false);
    onSelect(city.slug);
  };

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
      <input
        ref={inputRef}
        value={query}
        autoFocus={autoFocus}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          clearTimeout(closeTimer.current);
          setOpen(true);
        }}
        onBlur={() => {
          closeTimer.current = setTimeout(() => setOpen(false), 150);
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-10 w-full rounded-full border border-line bg-white pl-10 pr-4 text-sm text-ink outline-none transition placeholder:text-slate-500 focus:border-[hsl(var(--ring))] focus:ring-4 focus:ring-sky-wash"
      />

      {open && (
        <div className="absolute z-30 mt-2 w-full overflow-hidden rounded-2xl border border-line bg-white p-1 shadow-xl shadow-slate-900/10">
          {filtered.length === 0 ? (
            <div className="px-4 py-3 text-sm text-slate-500">No cities found.</div>
          ) : (
            filtered.map((city) => (
              <button
                key={city.slug}
                type="button"
                onMouseDown={() => handleSelect(city)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left text-sm hover:bg-canvas",
                  city.slug === selectedSlug && "bg-sky-wash",
                )}
              >
                <span className="h-8 w-10 shrink-0 overflow-hidden rounded-md bg-sky-wash">
                  <CityImage slug={city.slug} name="" />
                </span>
                <span className="font-medium text-ink">
                  {city.name}
                  <span className="ml-1 font-normal text-slate-500">{city.state}</span>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

/** One slot in the picker: the chosen city as a picture card, or a search box. */
function CitySlot({ index, slug, city, loading, error, allCities, onSelect, onRemove, canRemove }) {
  const color = CITY_COLORS[index].stroke;

  if (slug && (city || loading)) {
    const name = city?.city?.name ?? "";
    return (
      <div className="group relative">
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-sky-wash">
          {city ? <CityImage slug={slug} name={name} /> : <div className="h-full w-full animate-pulse" />}
          <button
            type="button"
            onClick={canRemove ? onRemove : () => onSelect("")}
            className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-600 shadow-sm transition hover:bg-white hover:text-ink"
            aria-label={`Remove ${name || "city"}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-2.5 flex items-center gap-2 px-1">
          <Dot color={color} />
          {city ? (
            <Link
              to={`/cities/${slug}`}
              state={{ from: "compare" }}
              className="min-w-0 font-semibold leading-snug text-ink underline-offset-4 hover:underline sm:truncate"
            >
              {name}
              <span className="ml-1 font-normal text-slate-500">{city.city?.state}</span>
            </Link>
          ) : (
            <span className="h-4 w-24 animate-pulse rounded-full bg-slate-100" />
          )}
        </div>
      </div>
    );
  }

  // On phones an empty slot spans the row, so the search box and its list have room.
  return (
    <div className="col-span-2 sm:col-span-1">
      <div className="flex flex-col justify-end gap-3 rounded-2xl border-2 border-dashed border-line p-4 sm:aspect-[4/3]">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-medium text-slate-500">
            <Dot color={color} />
            City {index + 1}
          </span>
          {canRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 hover:bg-canvas hover:text-ink"
              aria-label={`Remove city ${index + 1}`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <CitySelector allCities={allCities} selectedSlug={slug} onSelect={onSelect} placeholder="Search a city" />
      </div>
      {error && <p className="mt-2 px-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}

export default function Compare() {
  usePageTitle("Compare");

  const [searchParams, setSearchParams] = useSearchParams();

  // Slot count (2–4), initialised from URL
  const [slotCount, setSlotCount] = useState(() => {
    let count = MIN_CITIES;
    for (let i = MIN_CITIES; i < PARAM_KEYS.length; i++) {
      if (searchParams.get(PARAM_KEYS[i])) count = i + 1;
    }
    return count;
  });

  const slugs = PARAM_KEYS.slice(0, slotCount).map(
    (k) => searchParams.get(k) || "",
  );

  const [allCities, setAllCities] = useState([]);
  const [citiesLoading, setCitiesLoading] = useState(true);
  const [allCitiesError, setAllCitiesError] = useState(false);

  // One { data, error, loading } per slot.
  const slots = useCityDetailsList(slugs);

  // Load all cities once for the typeahead
  useEffect(() => {
    fetchAllCities()
      .then((list) => setAllCities(list))
      .catch(() => setAllCitiesError(true))
      .finally(() => setCitiesLoading(false));
  }, []);

  const handleSelect = useCallback(
    (index, slug) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (slug) next.set(PARAM_KEYS[index], slug);
        else next.delete(PARAM_KEYS[index]);
        return next;
      });
    },
    [setSearchParams],
  );

  const addSlot = () => setSlotCount((c) => Math.min(c + 1, MAX_CITIES));

  const removeSlot = (index) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      // Shift remaining slugs down to fill the gap
      for (let i = index; i < slotCount - 1; i++) {
        const val = next.get(PARAM_KEYS[i + 1]);
        if (val) next.set(PARAM_KEYS[i], val);
        else next.delete(PARAM_KEYS[i]);
      }
      next.delete(PARAM_KEYS[slotCount - 1]);
      return next;
    });
    setSlotCount((c) => Math.max(c - 1, MIN_CITIES));
  };

  const activeSlugs = slugs.filter(Boolean);
  const hasDuplicates = activeSlugs.length !== new Set(activeSlugs).size;

  // Only cities that have fully loaded
  const loadedCities = slugs
    .map((slug, i) => ({ slug, data: slots[i].data, color: CITY_COLORS[i] }))
    .filter((c) => c.slug && c.data);

  const canShowResults = loadedCities.length >= 2 && !hasDuplicates;

  // Started: the first city picked on this visit. Completed: each new set of 2+ cities shown.
  const hasAnyCity = activeSlugs.length > 0;
  const startedRef = useRef(false);
  useEffect(() => {
    if (!hasAnyCity || startedRef.current) return;
    startedRef.current = true;
    track("comparison_started", { count: activeSlugs.length });
  }, [hasAnyCity, activeSlugs.length]);
  const comparedKey = canShowResults ? loadedCities.map((c) => c.slug).sort().join(",") : "";
  useEffect(() => {
    if (!comparedKey) return;
    const cities = comparedKey.split(",");
    track("comparison_completed", { cities, count: cities.length });
  }, [comparedKey]);

  const tableRows = canShowResults
    ? [
        {
          metric: "Livability",
          values: loadedCities.map(
            (c) =>
              c.data?.livability?.score ??
              c.data?.stats?.livabilityScore ??
              null,
          ),
          dir: "high",
          group: "Livability",
          render: (v) => fmtLivability(v),
        },
        {
          metric: "Safety",
          values: loadedCities.map((c) => c.data?.stats?.averages?.safety),
          dir: "high",
          group: "What residents say",
          render: (v) => fmtOutOf10Plain(v),
        },
        {
          metric: "Affordability",
          values: loadedCities.map(
            (c) => c.data?.stats?.averages?.affordability,
          ),
          dir: "high",
          group: "What residents say",
          render: (v) => fmtOutOf10Plain(v),
        },
        {
          metric: "Walkability",
          values: loadedCities.map((c) => c.data?.stats?.averages?.walkability),
          dir: "high",
          group: "What residents say",
          render: (v) => fmtOutOf10Plain(v),
        },
        {
          metric: "Cleanliness",
          values: loadedCities.map((c) => c.data?.stats?.averages?.cleanliness),
          dir: "high",
          group: "What residents say",
          render: (v) => fmtOutOf10Plain(v),
        },
        {
          metric: "Overall",
          values: loadedCities.map((c) => c.data?.stats?.averages?.overall),
          dir: "high",
          group: "What residents say",
          render: (v) => fmtOutOf10Plain(v),
        },
        {
          metric: "Median rent",
          values: loadedCities.map((c) => c.data?.metrics?.medianRent),
          dir: "low",
          group: "The numbers",
          render: (v) => fmtMoney(v),
        },
        {
          metric: "Air quality",
          values: loadedCities.map((c) => c.data?.metrics?.aqiValue ?? null),
          dir: "low",
          group: "The numbers",
          render: (v) => (v != null ? `${v} AQI` : "N/A"),
        },
        {
          metric: "Comfortable days",
          values: loadedCities.map((c) => c.data?.metrics?.comfortableDays ?? null),
          dir: "high",
          group: "What it’s like",
          render: (v) => (v != null ? `${Math.round(v)} a year` : "N/A"),
        },
        {
          metric: "Summer high",
          values: loadedCities.map((c) => c.data?.metrics?.summerHighF ?? null),
          dir: null, // hotter isn't better or worse for everyone
          group: "What it’s like",
          render: (v) => (v != null ? `${Math.round(v)}°F` : "N/A"),
        },
        {
          metric: "Walkability (EPA)",
          values: loadedCities.map((c) => c.data?.metrics?.walkIndex ?? null),
          dir: "high",
          group: "What it’s like",
          render: (v) => (v != null ? `${Number(v).toFixed(1)} / 20` : "N/A"),
        },
        {
          metric: "Reviews",
          values: loadedCities.map((c) => c.data?.stats?.count ?? 0),
          dir: null,
          group: "The numbers",
          render: (v) => String(v ?? 0),
        },
      ]
    : [];

  // The rows chart reads each pick from the city list, so its scales and values share one source.
  const listBySlug = useMemo(() => new Map(allCities.map((c) => [c.slug, c])), [allCities]);
  const rowCities = loadedCities.map((c) => ({ slug: c.slug, name: c.data?.city?.name ?? c.slug, color: c.color.stroke }));
  const compareRows = canShowResults
    ? COMPARE_ROWS.map((def) => {
        const all = allCities.map((c) => safeNumOrNull(c[def.key])).filter((v) => v != null);
        return {
          ...def,
          min: Math.min(...all),
          max: Math.max(...all),
          values: loadedCities.map((c) => safeNumOrNull(listBySlug.get(c.slug)?.[def.key])),
        };
      }).filter((row) => row.values.some((v) => v != null))
    : [];

  const climate = useApiResource(fetchMonthlyClimate, [], { enabled: canShowResults, initial: {} });
  const weatherCities = rowCities
    .map((c) => ({ ...c, months: climate.data?.[c.slug] }))
    .filter((c) => c.months?.length === 12);
  const weatherRange = temperatureRange(weatherCities.map((c) => c.months));

  const gridCols =
    slotCount + (slotCount < MAX_CITIES ? 1 : 0) >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3";
  const groups = [...new Set(tableRows.map((r) => r.group))];

  /** Fills the first two slots with a suggested pair. */
  const pickPair = (pair) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("a", pair[0]);
        next.set("b", pair[1]);
        return next;
      },
      { replace: true },
    );
  const knownSlugs = new Set(allCities.map((c) => c.slug));
  const suggestions = SUGGESTED_PAIRS.filter((pair) => pair.every((s) => knownSlugs.has(s)));
  const nameOf = (slug) => allCities.find((c) => c.slug === slug)?.name ?? slug;

  return (
    <div className="animate-in fade-in duration-300">
      <PageHero title="Compare" description="Pick two to four cities and see them side by side." />

      {/* Picker */}
      {allCitiesError ? (
        <ErrorMessage message="Could not load the city list. Please refresh to try again." />
      ) : (
        <div className={cn("grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-5", gridCols)}>
          {slugs.map((slug, i) => (
            <CitySlot
              key={i}
              index={i}
              slug={slug}
              city={slots[i].data}
              loading={slots[i].loading}
              error={slots[i].error}
              allCities={allCities}
              onSelect={(s) => handleSelect(i, s)}
              onRemove={() => removeSlot(i)}
              canRemove={i >= MIN_CITIES}
            />
          ))}
          {slotCount < MAX_CITIES && (
            <button
              type="button"
              onClick={addSlot}
              disabled={citiesLoading}
              className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-2xl bg-canvas text-sm font-medium text-slate-500 transition-colors hover:bg-sky-wash hover:text-ink"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm">
                <Plus className="h-5 w-5" />
              </span>
              Add a city
            </button>
          )}
        </div>
      )}

      {hasDuplicates && (
        <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          You’ve picked the same city twice. Choose a different one for each slot.
        </p>
      )}

      {/* Nothing picked yet: offer a few pairs */}
      {activeSlugs.length === 0 && suggestions.length > 0 && (
        <div className="mt-8 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-500">Or try</span>
          {suggestions.map((pair) => (
            <button
              key={pair.join()}
              type="button"
              onClick={() => pickPair(pair)}
              className="rounded-full border border-line bg-white px-3.5 py-1.5 font-medium text-ink transition-colors hover:bg-canvas"
            >
              {nameOf(pair[0])} vs {nameOf(pair[1])}
            </button>
          ))}
        </div>
      )}

      {canShowResults && (
        <div className="mt-16 space-y-20">
          {/* Side by side, on the state's scale */}
          <PageSection
            title="Side by side"
            subtitle="The gray track runs from the lowest to the highest of all the cities we cover. Further right is better."
          >
            <CompareRows rows={compareRows} cities={rowCities} />
          </PageSection>

          {/* Weather, one chart per city on one shared scale */}
          {weatherCities.length > 0 && (
            <PageSection
              title="A year of weather"
              subtitle="Average high and low for each month, with rainy days underneath. NOAA 1991–2020 averages."
            >
              <div className="grid gap-x-10 gap-y-12 lg:grid-cols-2">
                {weatherCities.map((c) => (
                  <div key={c.slug}>
                    <h3 className="flex items-center gap-2 font-semibold text-ink">
                      <Dot color={c.color} />
                      {c.name}
                    </h3>
                    <p className="mb-4 mt-1 text-sm text-slate-600">{weatherSentence(c.months)}</p>
                    <YearOfWeather months={c.months} color={c.color} name={c.name} range={weatherRange} />
                  </div>
                ))}
              </div>
            </PageSection>
          )}

          {/* Money */}
          <PageSection
            title="What rent would take"
            subtitle="Median rent in each city, against your income and against what locals earn."
          >
            <CostCalculator cities={loadedCities} />
          </PageSection>

          {/* Every figure, including what residents rate them */}
          <PageSection title="All the numbers" subtitle="Every figure in one table, including how residents rate each city. A check marks the best on each line.">
            <details className="group">
              <summary className="inline-flex cursor-pointer list-none items-center rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-canvas">
                <span className="group-open:hidden">Show the table</span>
                <span className="hidden group-open:inline">Hide the table</span>
              </summary>
              <div className="mt-6">
                {/* Four cities can be wider than a phone: the table scrolls sideways and the labels stay put. */}
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[20rem] text-sm">
                    <thead>
                      <tr className="border-b border-line">
                        <th className="sticky left-0 z-10 w-28 bg-white pb-3 text-left font-normal text-slate-500 sm:w-40">
                          <span className="sr-only">Measure</span>
                        </th>
                        {loadedCities.map((c) => (
                          <th key={c.slug} className="pb-3 pl-4 text-right font-semibold text-ink">
                            <span className="inline-flex items-center gap-2">
                              <Dot color={c.color.stroke} />
                              <span className="max-w-[9rem] truncate">{c.data?.city?.name}</span>
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    {groups.map((group) => (
                      <tbody key={group}>
                        {group !== "Livability" && (
                          <tr>
                            <th colSpan={loadedCities.length + 1} className="pb-2 pt-7 text-left">
                              <span className="eyebrow">{group}</span>
                            </th>
                          </tr>
                        )}
                        {tableRows
                          .filter((row) => row.group === group)
                          .map((row) => {
                            const winner = bestIndex(row.values, row.dir);
                            const isHeadline = group === "Livability";
                            return (
                              <tr key={row.metric} className="border-b border-line/70">
                                <td className={cn("sticky left-0 z-10 bg-white py-3 pr-2 text-slate-600", isHeadline && "font-medium text-ink")}>
                                  {row.metric}
                                  {isHeadline && <span className="ml-1 text-xs font-normal text-slate-500">/100</span>}
                                </td>
                                {row.values.map((value, i) => (
                                  <td
                                    key={i}
                                    className={cn(
                                      "whitespace-nowrap py-3 pl-4 text-right tabular-nums",
                                      isHeadline ? "text-2xl font-semibold text-ink" : "text-ink",
                                      winner === i && !isHeadline && "font-semibold",
                                    )}
                                  >
                                    <span className="inline-flex items-center justify-end gap-1.5">
                                      {winner === i && (
                                        <Check className="h-3.5 w-3.5 text-sky-deep" aria-label="Best" />
                                      )}
                                      {row.render(value)}
                                    </span>
                                  </td>
                                ))}
                              </tr>
                            );
                          })}
                      </tbody>
                    ))}
                  </table>
                </div>
              </div>
            </details>
          </PageSection>
        </div>
      )}
    </div>
  );
}
