import { useId, useMemo, useState } from "react";
import { X } from "lucide-react";
import { matchCities } from "@/lib/browse";
import { cn } from "@/utils/utils";

/**
 * Pick one city from the list by typing (names and short names like "SLO" work).
 * Shows the chosen city as a chip with a clear button.
 */
export default function CityPicker({ cities, value, onChange, label, placeholder = "Type a city" }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const chosen = value ? cities.find((c) => c.slug === value) : null;
  const matches = useMemo(() => (query.trim() ? matchCities(cities, query) : []), [cities, query]);

  function pick(city) {
    onChange(city.slug);
    setQuery("");
    setOpen(false);
    setActive(-1);
  }

  if (chosen) {
    return (
      <div>
        <span className="text-sm font-medium text-slate-600">{label}</span>
        <div className="mt-2 flex">
          <span className="inline-flex items-center gap-2 rounded-full border border-ink bg-ink py-2 pl-4 pr-2 text-sm font-medium text-white">
            {chosen.name}
            <button
              type="button"
              onClick={() => onChange(null)}
              className="rounded-full p-1 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              aria-label={`Clear ${label.toLowerCase()}`}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <label htmlFor={id} className="text-sm font-medium text-slate-600">
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => Math.min(i + 1, matches.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter" && matches.length) {
            e.preventDefault();
            pick(matches[Math.max(active, 0)]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        role="combobox"
        aria-expanded={open && matches.length > 0}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
        autoComplete="off"
        className="mt-2 h-12 w-full rounded-2xl border border-line bg-white px-4 text-base text-ink outline-none placeholder:text-slate-400 focus:border-[hsl(var(--ring))] focus:ring-4 focus:ring-sky-wash"
      />
      {open && matches.length > 0 && (
        <ul id={`${id}-list`} role="listbox" className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-xl shadow-slate-900/10">
          {matches.map((city, i) => (
            <li
              key={city.slug}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(city);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn("cursor-pointer rounded-xl px-3 py-2.5 text-sm text-ink", i === active && "bg-canvas")}
            >
              {city.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
