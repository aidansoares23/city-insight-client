import { Link } from "react-router-dom";
import { factParts } from "@/lib/browse";
import CityImage from "@/components/city/CityImage";
import { cn } from "@/utils/utils";

/**
 * Browse tile for a city: a picture, the name, and one line of facts.
 * Scores live on the city page; a tile only shows one when Explore is sorted by it.
 */
export default function CityCard({ city, className, eager = false, sort = "name" }) {
  const slug = city?.slug || "";
  const name = city?.name || "Unknown city";
  const { lead, rest } = factParts(city, sort);

  return (
    <Link
      to={`/cities/${slug}`}
      state={{ from: "cities" }}
      className={cn(
        "group block rounded-2xl outline-none",
        "focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-4",
        className,
      )}
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-sky-wash">
        <CityImage slug={slug} name={name} eager={eager} className="tile-photo" />
      </div>
      <div className="px-1 pt-3">
        <div className="flex items-baseline gap-1.5">
          <h3 className="truncate text-base font-semibold text-ink underline-offset-4 decoration-sky-soft decoration-2 group-hover:underline">
            {name}
          </h3>
          {city?.state && <span className="shrink-0 text-sm text-slate-500">{city.state}</span>}
        </div>
        {lead && (
          <p className="mt-0.5 truncate text-[13px] text-slate-500 tabular-nums sm:text-sm">
            {lead}
            {/* With a sorted value leading, rent joins from tablet width up so phones don't truncate. */}
            {rest && <span className="hidden sm:inline"> · {rest}</span>}
          </p>
        )}
      </div>
    </Link>
  );
}
