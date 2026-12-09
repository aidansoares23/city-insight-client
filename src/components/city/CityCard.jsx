import { Link } from "react-router-dom";
import { factParts, isLivabilitySort } from "@/lib/browse";
import CityImage from "@/components/city/CityImage";
import { cn } from "@/utils/utils";

/** The livability score as a small frosted pill over the photo. */
function LivabilityPill({ score, label }) {
  return (
    <span className="absolute left-2.5 top-2.5 inline-flex items-baseline gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-ink shadow-sm backdrop-blur-sm tabular-nums">
      <span className="font-medium text-slate-500">{label}</span>
      {score}
    </span>
  );
}

/**
 * Browse tile for a city: a picture, the name, and one line of facts.
 * With `showLivability` (Explore), the score sits on the photo; otherwise a tile
 * only shows a score when Explore is sorted by it.
 */
export default function CityCard({ city, className, eager = false, sort = "name", showLivability = false }) {
  const slug = city?.slug || "";
  const name = city?.name || "Unknown city";
  const round = (v) => (v != null && Number.isFinite(Number(v)) ? Math.round(Number(v)) : null);
  // With personal priorities the pill shows the person's fit, unless Explore is
  // sorted by the balanced livability score: then it shows that, so the numbers
  // follow the order.
  const sortedByBalanced = sort === "livability" || sort === "livability_asc";
  const fit = sortedByBalanced ? null : round(city?.fitScore);
  const score = fit ?? round(city?.livabilityScore);
  const scoreLabel = fit != null ? "Your fit" : "Livability";
  const pill = showLivability && score != null;
  // The pill already shows livability, so don't lead the fact line with it too.
  const { lead, rest } = factParts(city, pill && isLivabilitySort(sort) ? "name" : sort);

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
        {pill && <LivabilityPill score={score} label={scoreLabel} />}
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
