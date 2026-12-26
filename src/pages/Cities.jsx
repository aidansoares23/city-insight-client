import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { track } from "@/lib/usageEvents";
import { LayoutGrid, Map as MapIcon, Search, X } from "lucide-react";
import CityCard from "@/components/city/CityCard";
import CitiesMap from "@/components/city/CitiesMap";
import { PhotoCredit } from "@/components/city/CityImage";
import { EXPLORE_PHOTO } from "@/lib/site-photos";
import { RegionChapter, RegionIntro, RegionPager, RegionPicker } from "@/components/city/ExploreRegions";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";
import { usePageTitle } from "@/hooks/usePageTitle";
import { fetchAllCities } from "@/lib/cities";
import { cn } from "@/utils/utils";
import {
  DEFAULT_SORT,
  SORTS,
  filterAndSort,
  groupByRegion,
  previewCities,
  regionOf,
  regionsPresent,
} from "@/lib/browse";
import { useLivabilityWeights } from "@/auth/livabilityWeights";
import { withPersonalScores } from "@/lib/personalFit";
import PrioritiesButton from "@/components/account/PrioritiesButton";

/** Cities per region on the overview: one row on desktop, two on phones. */
const PREVIEW_COUNT = 4;

/** Placeholder tiles while the list loads (same shape as the real ones). */
function TileSkeletons({ count = 8 }) {
  return Array.from({ length: count }, (_, i) => (
    <div key={i} aria-hidden="true">
      <div className="aspect-[4/3] animate-pulse rounded-2xl bg-sky-wash/70" />
      <div className="mt-3 h-4 w-2/3 animate-pulse rounded-full bg-slate-100" />
      <div className="mt-2 h-3 w-1/2 animate-pulse rounded-full bg-slate-100" />
    </div>
  ));
}

function TileGrid({ children }) {
  return <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 lg:grid-cols-4">{children}</div>;
}

/** The few sorts as chips; scrolls sideways on phones rather than wrapping. */
function SortChips({ sorts, active, onChange }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="hidden text-[13px] text-slate-500 sm:inline">Sort</span>
      <div
        role="group"
        aria-label="Sort"
        className="flex gap-1 overflow-x-auto scrollbar-none"
      >
        {sorts.map((s) => (
          <button
            key={s.value}
            type="button"
            onClick={() => onChange(s.value)}
            aria-pressed={active === s.value}
            className={cn(
              "h-11 shrink-0 whitespace-nowrap rounded-full px-3 text-[13px] transition-colors sm:h-8",
              active === s.value ? "bg-ink text-white" : "text-slate-600 hover:bg-slate-100 hover:text-ink",
            )}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ViewToggle({ view, setView }) {
  const option = (value, Icon, label) => (
    <button
      type="button"
      onClick={() => setView(value)}
      aria-pressed={view === value}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors sm:h-8",
        view === value ? "bg-ink text-white" : "text-slate-600 hover:text-ink",
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  );
  return (
    <div className="inline-flex h-11 shrink-0 rounded-full border border-line bg-white p-0.5 sm:h-auto">
      {option("grid", LayoutGrid, "Photos")}
      {option("map", MapIcon, "Map")}
    </div>
  );
}

export default function Cities() {
  usePageTitle("Explore");
  const [searchParams, setSearchParams] = useSearchParams();
  const [cities, setCities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const resultsTop = useRef(null);

  const query = searchParams.get("q") ?? "";
  const sort = searchParams.get("sort") ?? DEFAULT_SORT;
  const regionParam = searchParams.get("region") ?? "";
  const view = searchParams.get("view") === "map" ? "map" : "grid";
  const setView = (next) => updateParams({ view: next === "map" ? "map" : "" });

  /**
   * Keeps search, sort, region and view in the URL so Back and shared links restore
   * them. Typing replaces the entry; moving between regions adds one, so Back
   * returns to where you were.
   */
  function updateParams(changes, { push = false } = {}) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: !push },
    );
  }

  /** Opens a region (or "" for all) and, if you'd scrolled down, brings the top of the results back. */
  function goToRegion(next) {
    // Picking a region ends any search: the two never filter together.
    updateParams({ region: next, q: "" }, { push: true });
    const anchor = resultsTop.current;
    // The navbar covers the top 64px; below that the results' top is already in view.
    if (!anchor || anchor.getBoundingClientRect().top >= 64) return;
    const smooth = !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    anchor.scrollIntoView({
      block: "start",
      behavior: smooth ? "smooth" : "auto",
    });
  }

  /**
   * Search covers all of California, so typing leaves any region for All. That
   * first keystroke adds a history entry, so Back returns to the region; the
   * rest replace it, so Back doesn't step through every letter.
   */
  function searchFor(text) {
    updateParams({ q: text, region: "" }, { push: Boolean(regionParam) });
  }

  useEffect(() => {
    let alive = true;
    fetchAllCities()
      .then((list) => alive && setCities(list))
      .catch((err) => {
        console.error(err);
        if (alive) setError("We couldn't load the cities. Try refreshing the page.");
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  // With personal priorities, livability (tiles and sort) is the person's fit.
  const { weights } = useLivabilityWeights();
  const scored = useMemo(() => withPersonalScores(cities, weights), [cities, weights]);
  // "Your fit" only exists with priorities; a shared ?sort=fit link without
  // them, or a sort we no longer offer, falls back to the default.
  const sorts = useMemo(() => SORTS.filter((s) => s.value !== "fit" || weights), [weights]);
  const activeSort = sorts.some((s) => s.value === sort) ? sort : DEFAULT_SORT;
  const regions = useMemo(() => regionsPresent(cities), [cities]);
  const regionCounts = useMemo(() => {
    const counts = new Map();
    for (const city of cities) counts.set(regionOf(city), (counts.get(regionOf(city)) ?? 0) + 1);
    return counts;
  }, [cities]);
  // Search covers all of California, so a search wins over a region (even in a
  // shared link); so does a region we don't cover, or a typo.
  const region = !query && regions.includes(regionParam) ? regionParam : "";
  const filtered = useMemo(() => filterAndSort(scored, query, activeSort, region), [scored, query, activeSort, region]);
  // A region's own facts use all its cities, whatever the search says.
  const regionCities = useMemo(() => (region ? scored.filter((c) => regionOf(c) === region) : []), [scored, region]);

  // The overview (all regions, sorted by region) shows each region as a chapter.
  // A search shows every match, still grouped; otherwise a preview of each.
  const overview = activeSort === "region" && !region;
  const chapters = overview ? groupByRegion(filtered) : null;

  const n = filtered.length;

  // One search event once typing pauses; only the query's length and the result count, never the text.
  const searchLength = query.trim().length;
  useEffect(() => {
    if (loading || searchLength === 0) return;
    const timer = setTimeout(() => {
      track("city_searched", { results: n, length: searchLength });
      if (n === 0) track("city_search_no_results", { length: searchLength });
    }, 1200);
    return () => clearTimeout(timer);
  }, [loading, searchLength, n]);

  const cityCount = `${n} ${n === 1 ? "city" : "cities"}`;
  // A region's header already counts its cities.
  const countLine = region ? null : cityCount;

  const description = loading
    ? "Every city we cover, region by region."
    : `${cities.length} cities in ${regions.length} regions. Pick one to start, or wander them all below.`;

  return (
    <div className="animate-in fade-in duration-300">
      {/* Explore is for wandering (Home is where you search for a city you know), so regions lead. */}
      <section>
        <div className="relative overflow-hidden rounded-3xl bg-ink">
          <img
            src={EXPLORE_PHOTO.src}
            srcSet={EXPLORE_PHOTO.srcSet}
            sizes="(min-width: 1120px) 1072px, 100vw"
            alt={EXPLORE_PHOTO.alt}
            fetchPriority="high"
            className="h-80 w-full object-cover object-[30%_center] sm:h-[26rem]"
          />
          {/* Dark fade under the words so they stay readable over any part of the photo. */}
          <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-black/90 via-black/55 via-45% to-transparent to-80%" />
          <div className="absolute inset-x-0 bottom-0 px-5 pb-6 sm:px-10 sm:pb-9">
            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-5xl">Explore California</h1>
            <p className="mt-2 max-w-xl text-base text-white sm:text-lg">{description}</p>
          </div>
        </div>
        <PhotoCredit credit={EXPLORE_PHOTO.credit} className="mt-2 text-right" />
        {(loading || (!error && regions.length > 1)) && (
          <div className="mt-6">
            <h2 className="mb-3 text-sm font-medium text-slate-500">Browse by region</h2>
            {loading ? (
              <div className="flex gap-2 overflow-hidden sm:flex-wrap" aria-hidden="true">
                {Array.from({ length: 8 }, (_, i) => (
                  <div key={i} className="h-11 w-28 shrink-0 animate-pulse rounded-full bg-slate-100" />
                ))}
              </div>
            ) : (
              <RegionPicker
                regions={regions}
                counts={regionCounts}
                total={cities.length}
                active={region}
                onChange={goToRegion}
              />
            )}
          </div>
        )}
      </section>

      {/* Find, sort and view: a ruled band between choosing and browsing. On phones
          the search shares a row with the view toggle and the sorts get their own. */}
      <div
        ref={resultsTop}
        className="mt-10 flex scroll-mt-4 flex-wrap items-center gap-3 border-y border-line py-3 sm:flex-nowrap sm:gap-5"
      >
        <div className="relative min-w-0 flex-1 sm:w-60 sm:flex-none">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => searchFor(e.target.value)}
            placeholder="Find a city"
            aria-label="Find a city or region"
            className="h-11 w-full rounded-full border border-line bg-white pl-10 pr-9 text-[13px] sm:h-9 text-ink outline-none transition placeholder:text-slate-500 focus:border-[hsl(var(--ring))] focus:ring-4 focus:ring-sky-wash [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => updateParams({ q: "" })}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-500 hover:text-ink"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {view === "grid" && (
          <div className="order-last w-full min-w-0 sm:order-none sm:w-auto sm:flex-1">
            <SortChips
              sorts={sorts}
              active={activeSort}
              onChange={(v) => updateParams({ sort: v === DEFAULT_SORT ? "" : v })}
            />
          </div>
        )}
        <div className="shrink-0 sm:ml-auto">
          <ViewToggle view={view} setView={setView} />
        </div>
      </div>

      {/* Keyed so each region or sort fades in fresh instead of swapping in place. */}
      <div
        key={`${region}|${activeSort}|${view}`}
        className="pt-12 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500"
      >
        {region && !loading && <RegionIntro region={region} cities={regionCities} />}

        {error ? (
          <ErrorMessage message={error} />
        ) : !loading && filtered.length === 0 ? (
          <div className="rounded-2xl bg-canvas px-6 py-16 text-center">
            <p className="font-medium text-ink">No cities match “{query}”.</p>
            <button
              type="button"
              onClick={() => updateParams({ q: "" })}
              className="mt-2 text-sm text-sky-deep underline-offset-4 hover:underline"
            >
              Clear the search
            </button>
          </div>
        ) : view === "map" ? (
          loading ? (
            <div className="aspect-[16/9] animate-pulse rounded-2xl bg-sky-wash/70" />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-line">
              <CitiesMap cities={filtered} />
            </div>
          )
        ) : loading ? (
          <TileGrid>
            <TileSkeletons />
          </TileGrid>
        ) : chapters ? (
          <>
            {query && (
              <p className="mb-6 text-sm text-slate-500" aria-live="polite">
                {cityCount} {n === 1 ? "matches" : "match"} “{query}”
              </p>
            )}
            <div className={query ? "space-y-12" : "space-y-16 sm:space-y-20"}>
              {chapters.map(({ region: name, cities: list }, chapter) => {
                const shown = query ? list : previewCities(list, PREVIEW_COUNT);
                return (
                  <RegionChapter
                    key={name}
                    region={name}
                    cities={list}
                    shown={shown.length}
                    compact={Boolean(query)}
                    onOpen={() => goToRegion(name)}
                  >
                    <TileGrid>
                      {shown.map((city, i) => (
                        <CityCard
                          key={city.slug}
                          city={city}
                          eager={chapter < 2 && i < PREVIEW_COUNT}
                          sort={activeSort}
                        />
                      ))}
                    </TileGrid>
                  </RegionChapter>
                );
              })}
            </div>
          </>
        ) : (
          <>
            {(countLine || activeSort === "fit") && (
              <p className="mb-5 text-sm text-slate-500" aria-live="polite">
                {countLine}
                {activeSort === "fit" ? (
                  <>
                    {countLine ? " · " : ""}
                    {"Scores show your fit, from your priorities. "}
                    <PrioritiesButton className="underline underline-offset-4 hover:text-ink" />
                  </>
                ) : null}
              </p>
            )}
            <TileGrid>
              {filtered.map((city, i) => (
                <CityCard key={city.slug} city={city} eager={i < 8} sort={activeSort} />
              ))}
            </TileGrid>
          </>
        )}

        {region && !loading && !error && <RegionPager regions={regions} region={region} onChange={goToRegion} />}
      </div>
    </div>
  );
}
