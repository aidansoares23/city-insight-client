import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { countBeaten, rowOffset, swarmRows, unitPosition } from "@/lib/charts";

const DOT = 8; // px, every other city
const HOME_DOT = 14; // px, this city
const ROW = 7; // px between swarm rows
const MAX_H = 84; // px; a crowded strip packs its rows closer instead of growing

/** Width of an element, kept current as it resizes. */
function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

/**
 * Where one city sits among all of them on one measure: a thin line of faint dots,
 * one per city, with this city's dot in color. Replaces a bare number with its context.
 *
 * `cities` = [{ slug, name, value }] for every city with a value; `slug` marks this one.
 * `better` ("low" | "high" | null) words the sentence; `ends` = [left words, right words].
 */
export default function RankStrip({ label, cities, slug, format, better = null, beatWord, ends, aside, log = false, color = "#4797c2" }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);

  const home = cities.find((c) => c.slug === slug);
  const values = cities.map((c) => c.value);
  const min = Math.min(...values);
  const max = Math.max(...values);

  const layout = useMemo(() => {
    if (!width) return null;
    // `log` for measures that span orders of magnitude (population), so most cities aren't in one pile.
    const t = log ? Math.log : (v) => v;
    const x = (v) => DOT / 2 + unitPosition(t(v), t(min), t(max)) * (width - DOT);
    const xs = cities.map((c) => x(c.value));
    const rows = swarmRows(xs, DOT);
    const reach = Math.max(0, ...rows.map((r) => Math.abs(rowOffset(r))));
    const step = reach ? Math.min(ROW, (MAX_H - DOT - 8) / (2 * reach)) : ROW;
    const height = Math.max(HOME_DOT + 8, reach * 2 * step + DOT + 8);
    return { xs, rows, height, step };
  }, [cities, width, min, max, log]);

  const others = cities.length - 1;
  const beaten = home && better ? countBeaten(values, home.value, better) : null;
  const sentence =
    beaten == null || beaten === 0
      ? null
      : beaten === others
        ? `${beatWord} every other city we cover`
        : `${beatWord} ${beaten} of the other ${others} cities`;
  const tip = hover != null ? cities[hover] : null;

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <div className="flex items-baseline gap-3">
          <h3 className="text-sm font-medium text-slate-600">{label}</h3>
          <p className="text-xl font-semibold tabular-nums text-ink">{home ? format(home.value) : "N/A"}</p>
          {aside}
        </div>
        {sentence && <p className="text-sm text-slate-600">{sentence}</p>}
      </div>

      <div ref={ref} className="relative mt-2" style={{ height: layout?.height ?? 40 }} aria-hidden="true">
        <div className="absolute inset-x-0 top-1/2 h-px bg-line" />
        {layout &&
          cities.map((c, i) => {
            if (c.slug === slug) return null;
            const top = layout.height / 2 + rowOffset(layout.rows[i]) * layout.step - DOT / 2;
            return (
              <div
                key={c.slug}
                className={hover === i ? "absolute rounded-full bg-ink-soft" : "absolute rounded-full bg-slate-300"}
                style={{ left: layout.xs[i] - DOT / 2, top, width: DOT, height: DOT, boxShadow: "0 0 0 1px white" }}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover((cur) => (cur === i ? null : cur))}
              />
            );
          })}
        {layout && home && (
          <div
            className="absolute z-[1] rounded-full"
            style={{
              left: layout.xs[cities.indexOf(home)] - HOME_DOT / 2,
              top: layout.height / 2 - HOME_DOT / 2,
              width: HOME_DOT,
              height: HOME_DOT,
              backgroundColor: color,
              boxShadow: "0 0 0 2px white",
            }}
            onMouseEnter={() => setHover(cities.indexOf(home))}
            onMouseLeave={() => setHover(null)}
          />
        )}
        {tip && layout && (
          <div
            className="pointer-events-none absolute bottom-full z-10 mb-1 w-max max-w-[14rem] -translate-x-1/2 rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white shadow-lg"
            style={{ left: Math.min(Math.max(layout.xs[hover], 80), width - 80) }}
          >
            {tip.name}: {format(tip.value)}
          </div>
        )}
      </div>

      <div className="mt-1 flex justify-between gap-4 text-xs text-slate-500" aria-hidden="true">
        <span>{ends[0]} · {format(min)}</span>
        <span className="text-right">{format(max)} · {ends[1]}</span>
      </div>
    </div>
  );
}
