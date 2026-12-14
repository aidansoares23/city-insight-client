import { useState } from "react";
import { bestIndex, unitPosition } from "@/lib/charts";
import { cn } from "@/utils/utils";

/**
 * Two to four cities on shared scales, one row per measure. The gray track spans every
 * city in the state, so a row shows both how the picks compare and where they sit.
 * Rows with a better direction are turned so better is always on the right.
 *
 * `rows` = [{ key, label, ends: [left, right], better: "low"|"high"|null, min, max,
 *             format, values: [number|null per city] }]
 * `cities` = [{ slug, name, color }]
 */
export default function CompareRows({ rows, cities }) {
  const [hover, setHover] = useState(null); // { row, city }

  return (
    <div className="divide-y divide-line/70 border-y border-line">
      {rows.map((row) => {
        const flip = row.better === "low";
        const pos = (v) => {
          const p = unitPosition(v, row.min, row.max);
          return (flip ? 1 - p : p) * 100;
        };
        const present = row.values.map((v, i) => ({ v, i })).filter((d) => d.v != null);
        const best = bestIndex(row.values, row.better);
        const spans = present.map((d) => pos(d.v));
        const left = Math.min(...spans);
        const right = Math.max(...spans);
        const tip = hover?.row === row.key ? hover : null;

        return (
          <div key={row.key} className="grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[10rem_minmax(0,1fr)_14rem] sm:items-center">
            <div>
              <p className="font-medium text-ink">{row.label}</p>
              <p className="text-xs text-slate-500">
                {row.ends[0]} <span aria-hidden="true">←</span> <span aria-hidden="true">→</span> {row.ends[1]}
              </p>
            </div>

            <div className="relative mx-2 h-9" aria-hidden="true">
              <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-slate-100" />
              {present.length > 1 && (
                <div className="absolute top-1/2 h-1 -translate-y-1/2 bg-slate-300" style={{ left: `${left}%`, width: `${right - left}%` }} />
              )}
              {present.map(({ v, i }) => (
                <div
                  key={cities[i].slug}
                  className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{
                    left: `${pos(v)}%`,
                    backgroundColor: cities[i].color,
                    boxShadow: "0 0 0 2px white",
                    zIndex: tip?.city === i ? 3 : 1,
                  }}
                  onMouseEnter={() => setHover({ row: row.key, city: i })}
                  onMouseLeave={() => setHover(null)}
                />
              ))}
              {tip && (
                <div
                  className="pointer-events-none absolute bottom-full z-10 mb-1 w-max -translate-x-1/2 rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white shadow-lg"
                  style={{ left: `${Math.min(Math.max(pos(row.values[tip.city]), 15), 85)}%` }}
                >
                  {cities[tip.city].name}: {row.format(row.values[tip.city])}
                </div>
              )}
            </div>

            <ul className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-sm sm:grid-cols-1">
              {cities.map((c, i) => (
                <li key={c.slug} className="flex min-w-0 items-center gap-2">
                  <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} aria-hidden="true" />
                  <span className={cn("whitespace-nowrap tabular-nums", best === i ? "font-semibold text-ink" : "text-slate-600")}>
                    {row.values[i] != null ? row.format(row.values[i]) : "N/A"}
                  </span>
                  <span className="truncate text-slate-500">{c.name}</span>
                  {best === i && <span className="sr-only">(best)</span>}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
