import { Link } from "react-router-dom";
import { factParts } from "@/lib/browse";
import CityImage from "@/components/city/CityImage";
import { cn } from "@/utils/utils";

/**
 * Browse tile for a city: a picture, the name, and one line of facts.
 * No score on the photo: a tile only shows a score when Explore is sorted by
 * it, so the number explains the order instead of judging the place.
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
        <h3 className="truncate text-lg font-semibold tracking-tight text-ink underline-offset-4 sm:text-xl decoration-sky-soft decoration-2 group-hover:underline">
          {name}
        </h3>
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
