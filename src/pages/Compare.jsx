import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "@/services/api";
import { usePageTitle } from "@/hooks/usePageTitle";

import CityRadarChart from "@/components/city/CityRadarChart";
import CityImage from "@/components/city/CityImage";
import CostCalculator from "@/components/city/CostCalculator";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";
import { fetchAllCities } from "@/lib/cities";
import { CHART_COLORS } from "@/lib/chartColors";
import PageHero from "@/components/layout/PageHero";

import { Search, X, Plus, Check } from "lucide-react";

import { fmtMoney, safeNumOrNull } from "@/lib/format";
import { cn } from "@/utils/utils";

const PARAM_KEYS = ["a", "b", "c", "d"];
const MAX_CITIES = 4;
const MIN_CITIES = 2;

/** One colour per slot (navy, sky, terracotta, sage); matches --chart-1…4. */
const CITY_COLORS = CHART_COLORS.map((stroke) => ({ stroke }));

/** Pairs offered when nothing is picked yet. */
const SUGGESTED_PAIRS = [
  ["san-francisco-ca", "oakland-ca"],
  ["los-angeles-ca", "san-diego-ca"],
  ["sacramento-ca", "fresno-ca"],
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

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return allCities.slice(0, 8);
    return allCities
      .filter(
        (c) =>
          c.name?.toLowerCase().includes(q) ||
          c.state?.toLowerCase().includes(q) ||
          c.slug?.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [allCities, query]);

  const handleSelect = (city) => {
    setQuery("");
    setOpen(false);
    onSelect(city.slug);
  };

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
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
        className="h-10 w-full rounded-full border border-line bg-white pl-10 pr-4 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-[hsl(var(--ring))] focus:ring-4 focus:ring-sky-wash"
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
              className="truncate font-semibold text-ink underline-offset-4 hover:underline"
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

  return (
    <div>
      <div className="flex aspect-[4/3] flex-col justify-end gap-3 rounded-2xl border-2 border-dashed border-line p-4">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-medium text-slate-500">
            <Dot color={color} />
            City {index + 1}
          </span>
          {canRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-canvas hover:text-ink"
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

/** Returns the index of the best value, or null on tie / insufficient data. */
function findWinner(values, dir = "higher") {
  const nums = values.map((v) => safeNumOrNull(v));
  const valid = nums.filter((n) => n != null);
  if (valid.length < 2) return null;
  const best = dir === "higher" ? Math.max(...valid) : Math.min(...valid);
  if (nums.filter((n) => n === best).length > 1) return null; // tie
  return nums.findIndex((n) => n === best);
}

/** Calm results section heading. */
function Section({ title, subtitle, children }) {
  return (
    <section>
      <h2 className="text-2xl font-semibold text-ink">{title}</h2>
      {subtitle ? <p className="mt-1 text-slate-500">{subtitle}</p> : null}
      <div className="mt-6">{children}</div>
    </section>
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
  const slugKey = slugs.join(",");

  const [allCities, setAllCities] = useState([]);
  const [citiesLoading, setCitiesLoading] = useState(true);
  const [allCitiesError, setAllCitiesError] = useState(false);

  // Per-slot state (indexed 0–3)
  const [cityData, setCityData] = useState(Array(MAX_CITIES).fill(null));
  const [loadingStates, setLoadingStates] = useState(
    Array(MAX_CITIES).fill(false),
  );
  const [errorStates, setErrorStates] = useState(Array(MAX_CITIES).fill(""));

  // Load all cities once for the typeahead
  useEffect(() => {
    fetchAllCities()
      .then((list) => setAllCities(list))
      .catch(() => setAllCitiesError(true))
      .finally(() => setCitiesLoading(false));
  }, []);

  // Fetch details for each active slot
  useEffect(() => {
    const aliveFlags = Array.from({ length: slotCount }, () => ({
      alive: true,
    }));

    slugs.forEach((slug, i) => {
      if (!slug) {
        setCityData((prev) => {
          const n = [...prev];
          n[i] = null;
          return n;
        });
        setErrorStates((prev) => {
          const n = [...prev];
          n[i] = "";
          return n;
        });
        return;
      }

      setLoadingStates((prev) => {
        const n = [...prev];
        n[i] = true;
        return n;
      });
      setErrorStates((prev) => {
        const n = [...prev];
        n[i] = "";
        return n;
      });

      api
        .get(`/cities/${slug}/details`)
        .then((res) => {
          if (!aliveFlags[i].alive) return;
          setCityData((prev) => {
            const n = [...prev];
            n[i] = res.data;
            return n;
          });
        })
        .catch((err) => {
          if (!aliveFlags[i].alive) return;
          setErrorStates((prev) => {
            const n = [...prev];
            n[i] =
              err?.response?.status === 404
                ? "City not found."
                : "Failed to load city.";
            return n;
          });
          setCityData((prev) => {
            const n = [...prev];
            n[i] = null;
            return n;
          });
        })
        .finally(() => {
          if (!aliveFlags[i].alive) return;
          setLoadingStates((prev) => {
            const n = [...prev];
            n[i] = false;
            return n;
          });
        });
    });

    return () => {
      aliveFlags.forEach((f) => {
        f.alive = false;
      });
    };
  }, [slugKey, slotCount]); // eslint-disable-line react-hooks/exhaustive-deps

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
    setCityData((prev) => {
      const n = [...prev];
      n.splice(index, 1);
      n.push(null);
      return n;
    });
    setLoadingStates((prev) => {
      const n = [...prev];
      n.splice(index, 1);
      n.push(false);
      return n;
    });
    setErrorStates((prev) => {
      const n = [...prev];
      n.splice(index, 1);
      n.push("");
      return n;
    });
    setSlotCount((c) => Math.max(c - 1, MIN_CITIES));
  };

  const activeSlugs = slugs.filter(Boolean);
  const hasDuplicates = activeSlugs.length !== new Set(activeSlugs).size;

  // Only cities that have fully loaded
  const loadedCities = slugs
    .map((slug, i) => ({ slug, data: cityData[i], color: CITY_COLORS[i] }))
    .filter((c) => c.slug && c.data);

  const canShowResults = loadedCities.length >= 2 && !hasDuplicates;

  const radarCities = loadedCities.map((c) => ({
    averages: c.data?.stats?.averages ?? {},
    label: c.data?.city?.name || "",
    color: c.color.stroke,
  }));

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
          dir: "higher",
          group: "Livability",
          render: (v) => fmtLivability(v),
        },
        {
          metric: "Safety",
          values: loadedCities.map((c) => c.data?.stats?.averages?.safety),
          dir: "higher",
          group: "What residents say",
          render: (v) => fmtOutOf10Plain(v),
        },
        {
          metric: "Affordability",
          values: loadedCities.map(
            (c) => c.data?.stats?.averages?.affordability,
          ),
          dir: "higher",
          group: "What residents say",
          render: (v) => fmtOutOf10Plain(v),
        },
        {
          metric: "Walkability",
          values: loadedCities.map((c) => c.data?.stats?.averages?.walkability),
          dir: "higher",
          group: "What residents say",
          render: (v) => fmtOutOf10Plain(v),
        },
        {
          metric: "Cleanliness",
          values: loadedCities.map((c) => c.data?.stats?.averages?.cleanliness),
          dir: "higher",
          group: "What residents say",
          render: (v) => fmtOutOf10Plain(v),
        },
        {
          metric: "Overall",
          values: loadedCities.map((c) => c.data?.stats?.averages?.overall),
          dir: "higher",
          group: "What residents say",
          render: (v) => fmtOutOf10Plain(v),
        },
        {
          metric: "Typical rent",
          values: loadedCities.map((c) => c.data?.metrics?.medianRent),
          dir: "lower",
          group: "The numbers",
          render: (v) => fmtMoney(v),
        },
        {
          metric: "Air quality",
          values: loadedCities.map((c) => c.data?.metrics?.aqiValue ?? null),
          dir: "lower",
          group: "The numbers",
          render: (v) => (v != null ? `${v} AQI` : "N/A"),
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
              city={cityData[i]}
              loading={loadingStates[i]}
              error={errorStates[i]}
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
          {/* Side by side */}
          <Section title="Side by side" subtitle="A check marks the best of the group on each line.">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[20rem] text-sm">
                <thead>
                  <tr className="border-b border-line">
                    <th className="w-28 pb-3 text-left font-normal text-slate-500 sm:w-40">
                      <span className="sr-only">Measure</span>
                    </th>
                    {loadedCities.map((c) => (
                      <th key={c.slug} className="pb-3 text-right font-semibold text-ink">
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
                        const winner = row.dir ? findWinner(row.values, row.dir) : null;
                        const isHeadline = group === "Livability";
                        return (
                          <tr key={row.metric} className="border-b border-line/70">
                            <td className={cn("py-3 pr-4 text-slate-600", isHeadline && "font-medium text-ink")}>
                              {row.metric}
                              {isHeadline && <span className="ml-1 text-xs font-normal text-slate-400">/100</span>}
                            </td>
                            {row.values.map((value, i) => (
                              <td
                                key={i}
                                className={cn(
                                  "py-3 text-right tabular-nums",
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
          </Section>

          {/* Shape */}
          <Section title="How residents rate them" subtitle="Each line is a city; further out is better.">
            <div className="rounded-3xl bg-canvas p-4 sm:p-6">
              <CityRadarChart cities={radarCities} height={340} />
            </div>
          </Section>

          {/* Money */}
          <Section
            title="What it might cost"
            subtitle="A rough monthly budget for each city, scaled from its median rent."
          >
            <CostCalculator cities={loadedCities} />
          </Section>
        </div>
      )}
    </div>
  );
}
