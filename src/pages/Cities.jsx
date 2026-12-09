import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { LayoutGrid, Map, Search, X } from "lucide-react";
import CityCard from "@/components/city/CityCard";
import CitiesMap from "@/components/city/CitiesMap";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";
import PageHero from "@/components/layout/PageHero";
import { usePageTitle } from "@/hooks/usePageTitle";
import { fetchAllCities } from "@/lib/cities";
import { cn } from "@/utils/utils";
import { SORT_GROUPS, filterAndSort } from "@/lib/browse";
import { useLivabilityWeights } from "@/auth/livabilityWeights";
import { withPersonalScores } from "@/lib/personalFit";
import PrioritiesButton from "@/components/account/PrioritiesButton";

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

function ViewToggle({ view, setView }) {
  const option = (value, Icon, label) => (
    <button
      type="button"
      onClick={() => setView(value)}
      aria-pressed={view === value}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors",
        view === value ? "bg-ink text-white" : "text-slate-600 hover:text-ink",
      )}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
  return (
    <div className="inline-flex rounded-full border border-line bg-white p-0.5">
      {option("grid", LayoutGrid, "Photos")}
      {option("map", Map, "Map")}
    </div>
  );
}

export default function Cities() {
  usePageTitle("Explore");
  const [searchParams, setSearchParams] = useSearchParams();
  const [cities, setCities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [view, setView] = useState("grid");

  const query = searchParams.get("q") ?? "";
  const sort = searchParams.get("sort") ?? "name";

  /** Keeps search + sort in the URL so Back and shared links restore them. */
  function updateParam(key, value, fallback) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (!value || value === fallback) next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );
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
  // "Your fit" only exists with priorities; a shared ?sort=fit link falls back to A to Z.
  const activeSort = sort === "fit" && !weights ? "name" : sort;
  const sortGroups = useMemo(
    () =>
      SORT_GROUPS.map((g) => ({
        ...g,
        sorts: g.sorts
          .filter((s) => s.value !== "fit" || weights)
          // Next to "Your fit", say which livability the other two are.
          .map((s) => (weights && s.value.startsWith("livability") ? { ...s, label: `${s.label} (balanced)` } : s)),
      })),
    [weights],
  );
  const filtered = useMemo(() => filterAndSort(scored, query, activeSort), [scored, query, activeSort]);

  return (
    <div className="animate-in fade-in duration-300">
      <PageHero
        title="Explore"
        description="Every city we cover. Open one to see its numbers and what locals say."
      />

      {/* Toolbar */}
      <div className="sticky top-0 z-20 -mx-4 mb-8 flex flex-col gap-3 bg-white/90 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:flex-row sm:items-center sm:px-6 lg:-mx-10 lg:px-10">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => updateParam("q", e.target.value, "")}
            placeholder="Search cities"
            aria-label="Search cities"
            className="h-10 w-full rounded-full border border-line bg-white pl-10 pr-9 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-[hsl(var(--ring))] focus:ring-4 focus:ring-sky-wash [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => updateParam("q", "", "")}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:text-ink"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 sm:ml-auto">
          {view === "grid" && (
            <label className="flex items-center gap-2 text-sm text-slate-500">
              <span className="hidden sm:inline">Sort</span>
              <select
                value={activeSort}
                onChange={(e) => updateParam("sort", e.target.value, "name")}
                className="h-10 rounded-full border border-line bg-white px-4 text-sm text-ink outline-none transition focus:border-[hsl(var(--ring))] focus:ring-4 focus:ring-sky-wash"
              >
                {sortGroups.map((group) => (
                  <optgroup key={group.name} label={group.name}>
                    {group.sorts.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
          )}
          <div className="ml-auto sm:ml-0">
            <ViewToggle view={view} setView={setView} />
          </div>
        </div>
      </div>

      {error ? (
        <ErrorMessage message={error} />
      ) : !loading && filtered.length === 0 ? (
        <div className="rounded-2xl bg-canvas px-6 py-16 text-center">
          <p className="font-medium text-ink">No cities match “{query}”.</p>
          <button
            type="button"
            onClick={() => updateParam("q", "", "")}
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
      ) : (
        <>
          <p className="mb-5 text-sm text-slate-500" aria-live="polite">
            {loading ? "Loading cities…" : `${filtered.length} ${filtered.length === 1 ? "city" : "cities"}`}
            {!loading && weights && !activeSort.startsWith("livability") ? (
              <>
                {" · Scores show your fit, from your priorities. "}
                <PrioritiesButton className="underline underline-offset-4 hover:text-ink" />
              </>
            ) : null}
          </p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 lg:grid-cols-3 xl:grid-cols-4">
            {loading ? (
              <TileSkeletons />
            ) : (
              filtered.map((city, i) => <CityCard key={city.slug} city={city} eager={i < 8} sort={activeSort} showLivability />)
            )}
          </div>
        </>
      )}
    </div>
  );
}
