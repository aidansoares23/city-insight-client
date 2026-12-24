import { useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, ArrowRight } from "lucide-react";
import CityImage from "@/components/city/CityImage";
import { cn } from "@/utils/utils";
import { matchCities, matchedAlias } from "@/lib/browse";

/**
 * Big friendly search box with city suggestions. Choosing a suggestion opens
 * that city; pressing Enter on free text opens Explore filtered by it.
 */
export default function CitySearch({ cities = [], className, autoFocus = false }) {
  const navigate = useNavigate();
  const listId = useId();
  const inputRef = useRef(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const suggestions = useMemo(() => matchCities(cities, query), [cities, query]);
  const showList = open && suggestions.length > 0;

  function goToCity(city) {
    setOpen(false);
    navigate(`/cities/${city.slug}`);
  }

  function submit() {
    if (active >= 0 && suggestions[active]) return goToCity(suggestions[active]);
    const q = query.trim();
    if (suggestions.length === 1) return goToCity(suggestions[0]);
    navigate(q ? `/cities?q=${encodeURIComponent(q)}` : "/cities");
  }

  function onKeyDown(e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, -1));
    } else if (e.key === "Escape") {
      setOpen(false);
      setActive(-1);
    }
  }

  return (
    <form
      role="search"
      className={cn("relative", className)}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="flex items-center gap-2 rounded-full border border-line bg-white p-1.5 pl-5 shadow-lg shadow-slate-900/5 transition focus-within:border-[hsl(var(--ring))] focus-within:ring-4 focus-within:ring-sky-wash">
        <Search className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={onKeyDown}
          placeholder="Search a city, like Pasadena or SLO"
          aria-label="Search cities"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          className="h-11 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-slate-500"
        />
        <button
          type="submit"
          className="inline-flex h-11 items-center gap-1.5 rounded-full bg-ink px-5 text-sm font-medium text-white transition-colors hover:bg-ink-soft"
        >
          <span className="hidden sm:inline">Explore</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only sm:hidden">Search</span>
        </button>
      </div>

      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-line bg-white p-1.5 text-left shadow-xl shadow-slate-900/10"
        >
          {suggestions.map((city, i) => (
            <li
              key={city.slug}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                goToCity(city);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2",
                i === active ? "bg-canvas" : "",
              )}
            >
              <span className="h-10 w-12 shrink-0 overflow-hidden rounded-lg bg-sky-wash">
                <CityImage slug={city.slug} name="" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-ink">{city.name}</span>
                <span className="block text-xs text-slate-500">
                  {matchedAlias(city, query) ? `Matches “${query.trim()}” · ${city.state}` : city.state}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
